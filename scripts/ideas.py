#!/usr/bin/env python3
"""Build this week's candidate ideas from the channel itself, with plain rules and no AI.

Every premise in data/premises.json grows out of videos that are on the channel already
(data/channel.json). The season decides first, then how well the videos behind it did. A
headline of the last seven days can only help with timing: it never brings an idea in.
Premises and near-copies used in the last 12 weeks are skipped.
"""
from __future__ import annotations

import argparse
import datetime as dt
import re
from pathlib import Path

from rapidfuzz import fuzz

from collect import ROOT, UTC, read_json, stamp, write_json

TARGET, MAX_PILLAR, WEEKS, SAME = 3, 1, 12, 72
# Sport, war, crime and accidents fill the feeds, but they are not a reason for this channel to film.
SKIP = re.compile(r"جثة|اغتصاب|اعتداء|جريمة|انتحار|agression|perd une main|murder|suicide|مباراة|مباريات|الدوري|برشلونة|ريال مدريد|هداف|منتخب|كأس|لاعب|league|football|soccer|liga|coupe du monde|"
                  r"raja|wydad|قصف|غارة|ضربات|صاروخ|صواريخ|قتلى|مقتل|tué|killed|strike|viol|sexuel|meurt|mort", re.I)
ALIASES = {"الما": "ماء", "ما": "", "ديال": "", "د": "", "فلوس": "مال", "درهم": "مال", "دار": "سكن", "الديور": "سكن", "ديور": "سكن",
           "بيت": "سكن", "الماكله": "طعام", "ماكله": "طعام", "كلينا": "طعام", "طوموبيل": "سيارة", "شحال": "كم", "كيفاش": "كيف",
           "علاش": "لماذا", "شنو": "ماذا", "فين": "اين", "شكون": "من", "l3id": "عيد", "darija": "دارجه", "maroc": "مغرب",
           "المغرب": "مغرب", "morocco": "مغرب", "دراري": "اطفال", "الدراري": "اطفال"}
STOP = set("في من على عن الى مع هاد هادي هذا هذه اللي و ولا واش كل واحد وحده غير بلا باش حتى عند ملي نفس".split())


def norm(text: str) -> str:
    text = re.sub(r"[\u064b-\u0652\u0640]", "", str(text).lower())
    for old, new in (("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ٱ", "ا"), ("ة", "ه"), ("ى", "ي"), ("ڭ", "ك"), ("é", "e"), ("è", "e"),
                     ("ê", "e"), ("à", "a"), ("â", "a"), ("ç", "c"), ("î", "i"), ("ô", "o"), ("û", "u")):
        text = text.replace(old, new)
    return re.sub(r"[^\w]+", " ", text).strip()


def tokens(text: str) -> list[str]:
    out = []
    for word in norm(text).split():
        word = norm(ALIASES.get(word, word))
        if len(word) > 4 and word.startswith("ال"):
            word = word[2:]
        if word and word not in STOP and not word.isdigit():
            out.append(word)
    return out


def similar(a: str, b: str) -> float:
    return fuzz.token_set_ratio(" ".join(tokens(a)), " ".join(tokens(b)))


def concept(idea: dict) -> str:
    return f"{idea.get('title', '')} {idea.get('question', '')}"


def repeats(idea: dict, others: list[dict]) -> dict | None:
    """The earlier idea this one repeats, or None. A sequel must say which idea it follows."""
    for other in others:
        if idea.get("follows") and idea["follows"] == other.get("id"):
            continue
        same_premise = idea.get("premise") and idea.get("premise") == other.get("premise")
        if same_premise or similar(idea["title"], other.get("title", "")) >= SAME + 10 or \
                fuzz.token_sort_ratio(" ".join(tokens(concept(idea))), " ".join(tokens(concept(other)))) >= SAME:
            return other
    return None


def hits(key: str, words: set[str]) -> bool:
    key = norm(key)
    if key in words:
        return True
    if not re.search(r"[\u0600-\u06ff]", key):
        return False
    return any(p + key in words for p in ("ال", "وال", "بال", "لل", "و", "ب", "ل", "فال"))


def evidence_for(premise: dict, signals: list[dict]) -> list[dict]:
    found = []
    for item in signals:
        headlines = [item["title"]] + [n["title"] for n in item.get("news", [])[:1]]
        if any(SKIP.search(h) for h in headlines):
            continue
        # A trend must match in its own words, not only in an attached headline.
        words = set(norm(item["title"]).split())
        matched = sorted({k for k in premise["keys"] if hits(k, words)})
        if matched:
            found.append({**item, "matched": matched})
    order = {"maroc": 0, "arab": 1, "world": 2}
    found.sort(key=lambda i: (order[i["region"]], i["type"] != "trend", -len(i["matched"])))
    picked, sources = [], set()
    for item in found:  # different sources first
        if item["source"] not in sources:
            picked.append(item)
            sources.add(item["source"])
    return picked[:3]


def short(item: dict, names: dict) -> dict:
    return {"url": item["url"], "title": item["title"], "source": names.get(item["source"], item["source"]), "type": item["type"],
            "region": item["region"], "date": (item.get("published") or item["first_seen"])[:10], "matched": item["matched"],
            **({"volume": item["volume"]} if item.get("volume") else {})}


def in_season(premise: dict, day: dt.date) -> bool:
    """A premise without a season fits any week."""
    first, last = premise.get("season") or ("", "9999")
    return first <= day.isoformat() <= last


def build(premises: list[dict], signals: dict, history: list[dict], current: list[dict], start: str, channel: dict) -> list[dict]:
    names = {s["id"]: s["name"] for s in signals.get("sources", [])}
    strong = {v["id"] for v in channel.get("videos", []) if v.get("strong")}
    monday = dt.date.fromisoformat(start)
    ideas = [dict(i) for i in current]
    pillars: dict[str, int] = {}
    for idea in ideas:
        pillars[idea["pillar"]] = pillars.get(idea["pillar"], 0) + 1
    # Rotate by week, so that premises of the same strength take turns.
    turn = monday.toordinal() // 7 % max(1, len(premises))
    ranked = []
    for premise in premises[turn:] + premises[:turn]:
        if in_season(premise, monday + dt.timedelta(days=6)):
            found = evidence_for(premise, signals["items"])
            score = 4 * bool(premise.get("season")) + 2 * (premise["videos"][0] in strong) + bool(found)
            ranked.append((score, premise, found))
    ranked.sort(key=lambda r: r[0], reverse=True)
    for _, premise, found in ranked:
        if len(ideas) >= TARGET:
            break
        if pillars.get(premise["pillar"], 0) >= MAX_PILLAR:
            continue
        idea = {"id": f"w{start}-{premise['id']}", "premise": premise["id"], "week": start, "origin": "rules", "scene": premise["theme"],
                **{k: premise[k] for k in ("tag", "kind", "time", "method", "title", "titles", "question", "why", "footage", "unknown",
                                           "next", "pillar", "videos")},
                **({"by": premise["season"][1]} if premise.get("season") else {}), "signals": [short(i, names) for i in found]}
        if repeats(idea, history + ideas):
            continue
        pillars[premise["pillar"]] = pillars.get(premise["pillar"], 0) + 1
        ideas.append(idea)
    return ideas


def update(premises: list[dict], signals: dict, earlier: dict, curated: dict, now: dt.datetime, channel: dict) -> dict:
    start = (now.date() - dt.timedelta(days=now.weekday())).isoformat()
    # Ideas from before 2026-12-29 came from headlines and had nothing to do with the channel.
    old = [{**w, "ideas": [i for i in w["ideas"] if i.get("videos")]} for w in earlier.get("weeks", [])]
    weeks = [w for w in old if w["start"] != start and w["ideas"]][-(WEEKS - 1):]
    current = next((w["ideas"] for w in old if w["start"] == start), [])
    history = [i for w in weeks for i in w["ideas"]] + curated.get("ideas", []) + \
              [w["dropped"] for w in curated.get("weeks", []) if w.get("dropped")]
    ideas = [i for i in current if i.get("origin") == "weekly"]
    ideas += build(premises, signals, history + ideas, [i for i in current if i.get("origin") != "weekly"], start, channel)
    return {"schema": 1, "updated_at": stamp(now), "signals_at": signals.get("collected_at"),
            **({"weekly": earlier["weekly"]} if earlier.get("weekly") else {}),
            "weeks": weeks + [{"start": start, "ideas": ideas}]}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--signals", type=Path, default=ROOT / "data" / "signals.json")
    parser.add_argument("--out", type=Path, default=ROOT / "data" / "candidates.json")
    args = parser.parse_args()
    signals = read_json(args.signals)
    if not signals.get("items"):
        print("No signals, so no new ideas. The previous file was left as it was.")
        return 0
    data = update(read_json(ROOT / "data" / "premises.json")["premises"], signals, read_json(args.out),
                  read_json(ROOT / "data" / "ideas.json"), dt.datetime.now(UTC),
                  read_json(ROOT / "data" / "channel.json"))
    write_json(args.out, data)
    print(f"{len(data['weeks'][-1]['ideas'])} ideas for the week of {data['weeks'][-1]['start']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
