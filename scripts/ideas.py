#!/usr/bin/env python3
"""Build this week's candidate ideas from real signals, with plain rules and no AI.

A premise from data/premises.json is suggested only when headlines or trends collected
in the last seven days match it. Everything the site shows about "why now" is a link to
one of those headlines. Premises and near-copies used in the last 12 weeks are skipped.
"""
from __future__ import annotations

import argparse
import datetime as dt
import re
from pathlib import Path

from rapidfuzz import fuzz

from collect import ROOT, UTC, read_json, stamp, write_json

TARGET, MAX_EVERGREEN, MAX_THEME, WEEKS, SAME = 10, 3, 1, 12, 72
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


def build(premises: list[dict], signals: dict, history: list[dict], current: list[dict], start: str) -> list[dict]:
    names = {s["id"]: s["name"] for s in signals.get("sources", [])}
    ideas = [dict(i) for i in current]
    themes: dict[str, int] = {}
    for idea in ideas:
        themes[idea["scene"]] = themes.get(idea["scene"], 0) + 1
    ranked = []
    for premise in premises:
        found = evidence_for(premise, signals["items"]) if premise["keys"] else []
        if premise["keys"] and not found:
            continue
        local = sum(i["region"] == "maroc" for i in found)
        ranked.append((bool(found), local, len(found), any(i["type"] == "trend" for i in found), premise, found))
    ranked.sort(key=lambda r: (r[0], r[1] > 0, r[3], r[2]), reverse=True)
    evergreen = sum(not i["signals"] for i in ideas)
    # Rotate evergreen premises by week, so the same three are not always first.
    turn = dt.date.fromisoformat(start).toordinal() // 7
    supported = [r for r in ranked if r[0]]
    timeless = [r for r in ranked if not r[0]]
    timeless = timeless[turn % max(1, len(timeless)):] + timeless[:turn % max(1, len(timeless))]
    for _, local, count, trend, premise, found in supported + timeless:
        if len(ideas) >= TARGET:
            break
        if themes.get(premise["theme"], 0) >= MAX_THEME or (not found and evergreen >= MAX_EVERGREEN):
            continue
        if found and any(found[0]["url"] == s["url"] for i in ideas for s in i["signals"][:1]):
            continue  # one headline should not carry two ideas in the same week
        idea = {"id": f"w{start}-{premise['id']}", "premise": premise["id"], "week": start, "origin": "rules",
                "scene": premise["theme"], **{k: premise[k] for k in ("tag", "kind", "time", "method", "title", "titles", "question",
                                                                     "why", "footage", "unknown", "next")},
                "signals": [short(i, names) for i in found]}
        if repeats(idea, history + ideas):
            continue
        evergreen += not found
        themes[premise["theme"]] = themes.get(premise["theme"], 0) + 1
        ideas.append(idea)
    return ideas


def update(premises: list[dict], signals: dict, earlier: dict, curated: dict, now: dt.datetime) -> dict:
    start = (now.date() - dt.timedelta(days=now.weekday())).isoformat()
    weeks = [w for w in earlier.get("weeks", []) if w["start"] != start][-(WEEKS - 1):]
    current = next((w["ideas"] for w in earlier.get("weeks", []) if w["start"] == start), [])
    history = [i for w in weeks for i in w["ideas"]] + curated.get("ideas", []) + \
              [w["dropped"] for w in curated.get("weeks", []) if w.get("dropped")]
    ideas = build(premises, signals, history, current, start)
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
                  read_json(ROOT / "data" / "ideas.json"), dt.datetime.now(UTC))
    write_json(args.out, data)
    print(f"{len(data['weeks'][-1]['ideas'])} ideas for the week of {data['weeks'][-1]['start']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
