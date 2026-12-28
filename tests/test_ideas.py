import datetime as dt
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import ideas  # noqa: E402

PREMISES = json.loads((ROOT / "data" / "premises.json").read_text(encoding="utf-8"))["premises"]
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

    def test_sources_change_the_ideas(self):
        water = ideas.update(PREMISES, signals("سدود المغرب تنهي السنة بمخزون مائي"), {}, {}, MONDAY)
        homes = ideas.update(PREMISES, signals("مفارقة السكن في المملكة"), {}, {}, MONDAY)
        self.assertIn("water-day", self.premise_ids(water))
        self.assertNotIn("water-day", self.premise_ids(homes))
        self.assertIn("rent-math", self.premise_ids(homes))

    def test_every_dated_idea_links_to_what_was_collected(self):
        data = ideas.update(PREMISES, signals("مفارقة السكن في المملكة"), {}, {}, MONDAY)
        for idea in week(data):
            for s in idea["signals"]:
                self.assertEqual(s["url"], "https://example.org/0")

    def test_next_week_has_no_repeat(self):
        news = signals("سدود المغرب", "مفارقة السكن", "الذكاء الاصطناعي في العمل", "هجرة الشباب إلى إيطاليا")
        one = ideas.update(PREMISES, news, {}, {}, MONDAY)
        two = ideas.update(PREMISES, news, one, {}, MONDAY + dt.timedelta(days=7))
        first, second = one["weeks"][-1]["ideas"], week(two)
        self.assertTrue(second)
        self.assertFalse({i["premise"] for i in first} & {i["premise"] for i in second})
        for idea in second:
            self.assertIsNone(ideas.repeats(idea, first))

    def test_same_week_keeps_its_ideas(self):
        one = ideas.update(PREMISES, signals("سدود المغرب"), {}, {}, MONDAY)
        two = ideas.update(PREMISES, signals("مفارقة السكن"), one, {}, MONDAY + dt.timedelta(days=2))
        before = [i["id"] for i in week(one)]
        self.assertEqual([i["id"] for i in week(two)][:len(before)], before)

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

    def test_no_match_means_only_a_few_evergreen_ideas(self):
        data = ideas.update(PREMISES, signals("zzz"), {}, {}, MONDAY)
        self.assertLessEqual(len(week(data)), ideas.MAX_EVERGREEN)


if __name__ == "__main__":
    unittest.main()
