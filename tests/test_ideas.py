import datetime as dt
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import ideas  # noqa: E402

PREMISES = json.loads((ROOT / "data" / "premises.json").read_text(encoding="utf-8"))["premises"]
CHANNEL = json.loads((ROOT / "data" / "channel.json").read_text(encoding="utf-8"))
MONDAY = dt.datetime(2026, 12, 28, 18, tzinfo=dt.timezone.utc)


def signals(*titles, region="maroc"):
    return {"collected_at": "2026-12-28T18:00:00Z", "sources": [{"id": "s", "name": "S"}], "items": [
        {"id": str(n), "type": "news", "source": f"s{n}", "region": region, "title": t, "url": f"https://example.org/{n}",
         "published": "2026-12-28T10:00:00Z", "first_seen": "2026-12-28T10:00:00Z"} for n, t in enumerate(titles)]}


def week(data):
    return data["weeks"][-1]["ideas"]


class Ideas(unittest.TestCase):
    def premise_ids(self, data):
        return {i["premise"] for i in week(data)}

    def make(self, news, earlier=None, days=0):
        return ideas.update(PREMISES, news, earlier or {}, {}, MONDAY + dt.timedelta(days=days), CHANNEL)

    def test_every_premise_continues_real_videos(self):
        known, pillars = {v["id"] for v in CHANNEL["videos"]}, {p["id"] for p in CHANNEL["pillars"]}
        for premise in PREMISES:
            self.assertTrue(premise["videos"] and set(premise["videos"]) <= known, premise["id"])
            self.assertIn(premise["pillar"], pillars)

    def test_no_headline_is_needed_and_none_brings_an_idea(self):
        quiet, loud = self.make(signals("zzz")), self.make(signals("سدود المغرب", "أزمة السكن", "الذكاء الاصطناعي"))
        self.assertEqual(self.premise_ids(quiet), self.premise_ids(loud))
        self.assertEqual(len(week(quiet)), ideas.TARGET)
        self.assertGreaterEqual(len({i["pillar"] for i in week(quiet)}), 3)

    def test_matching_headline_is_linked(self):
        found = [i for i in week(self.make(signals("انطلاق موسم جديد", "ارتفاع أسعار الخضر", "الناس يستعدون ليناير"))) if i["signals"]]
        self.assertTrue(found)
        self.assertTrue(all(s["url"].startswith("https://example.org/") for i in found for s in i["signals"]))

    def test_season_opens_and_closes(self):
        self.assertIn("yennayer-table", self.premise_ids(self.make(signals("zzz"))))
        later = self.premise_ids(self.make(signals("zzz"), days=28))
        self.assertTrue({"ramadan-village", "ramadan-old"} <= later)
        self.assertNotIn("yennayer-table", later)

    def test_old_headline_ideas_are_dropped(self):
        old = {"weeks": [{"start": "2026-12-28", "ideas": [{"id": "x", "title": "أزمة السكن", "origin": "rules", "scene": "home", "signals": []}]}]}
        self.assertNotIn("x", {i["id"] for i in week(self.make(signals("zzz"), old))})

    def test_next_week_has_no_repeat(self):
        one = self.make(signals("zzz"))
        two = self.make(signals("zzz"), one, 7)
        first, second = one["weeks"][-1]["ideas"], week(two)
        self.assertEqual(len(second), ideas.TARGET)
        self.assertFalse({i["premise"] for i in first} & {i["premise"] for i in second})

    def test_same_week_keeps_its_ideas(self):
        one = self.make(signals("zzz"))
        self.assertEqual([i["id"] for i in week(self.make(signals("موسم"), one, 2))], [i["id"] for i in week(one)])

    def test_new_wording_is_still_the_same_idea(self):
        old = {"id": "a", "title": "شحال خاصك تخدم باش تشري دار فالمغرب؟", "question": "بصالير عادي، شحال ديال السنين باش تشري دار؟"}
        copy = {"title": "كيفاش تعرف شحال خاصك تخدم باش تشري دار ف المغرب", "question": "شحال من السنين بصالير عادي باش تشري الدار؟"}
        other = {"title": "شكون كيربح فالحولي ديال العيد؟", "question": "فين كيمشي الثمن ديال الحولي؟"}
        self.assertIsNotNone(ideas.repeats(copy, [old]))
        self.assertIsNone(ideas.repeats({**copy, "follows": "a"}, [old]))
        self.assertIsNone(ideas.repeats(other, [old]))

    def test_premises_differ_from_each_other(self):
        for n, premise in enumerate(PREMISES):
            twin = ideas.repeats({"title": premise["title"], "question": premise["question"]}, PREMISES[:n])
            self.assertIsNone(twin, f"{premise['id']} repeats {twin and twin['id']}")


if __name__ == "__main__":
    unittest.main()
