import datetime as dt
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import ideas
import weekly

NOW = dt.datetime(2027, 1, 4, 7, tzinfo=dt.timezone.utc)
ARTICLE = "Le prix du kilo est passe de 12 a 18 dirhams en un an, selon l'office. " * 8
SIGNALS = {"items": [{"id": f"n{n}", "type": "news", "source": "hespress", "region": "maroc", "title": t, "url": f"https://www.hespress.com/{n}",
                      "published": "2027-01-04T06:00:00Z", "first_seen": "2027-01-04T06:00:00Z"}
                     for n, t in enumerate(["الكتب القديمة رجعات", "جثة فواد"])], "collected_at": "2027-01-04T07:00:00Z"}
CHANNEL = json.loads((ROOT / "data" / "channel.json").read_text(encoding="utf-8"))
PAGE = {"source": "ويكيبيديا", "title": "Souk", "url": "https://fr.wikipedia.org/wiki/Souk", "text": ARTICLE}
PICK = {"videos": ["V5"], "pillar": "market", "title": "علاش البصلة غلات؟", "question": "شكون كيربح؟", "searches": [{"lang": "fr", "q": "Souk"}]}
WEEK = {"weeks": [{"start": "2027-01-04", "ideas": []}]}
OTHER = {"article": 1, "quote": "18 dirhams en un an, selon l'office", "fact": "هادشي وقع فعام"}


def answer(**more):
    return {"title": "علاش البصلة غلات؟", "question": "شكون كيربح فالبصلة؟", "why": "كلشي كيشريها", "scene": "food", "method": "moment",
            "hook": "مول البصلة ساكت.", "titles": ["بصلة"], "steps": ["سير للسوق"],
            "facts": [{"article": 1, "quote": "Le prix du kilo est passe de 12 a 18 dirhams", "fact": "الثمن طلع من 12 ل 18 درهم"}, OTHER], **more}


def run(made, picks=None, read=lambda lang, query: [PAGE]):
    seen = []

    def ask(prompt, key, names):
        seen.append(prompt)
        return {"ideas": picks or [PICK]} if "Propose 6" in prompt else made
    return weekly.build(SIGNALS, WEEK, {}, CHANNEL, "k", NOW, ask=ask, read=read), seen


class Weekly(unittest.TestCase):
    def test_checked_fact_is_kept_with_its_link_and_without_the_quote(self):
        made, seen = run(answer())
        self.assertEqual(made[0]["facts"][:1], [{"title": "ويكيبيديا: Souk", "url": PAGE["url"], "fact": "الثمن طلع من 12 ل 18 درهم"}])
        self.assertEqual((made[0]["origin"], made[0]["scene"]), ("weekly", "food"))
        self.assertEqual(made[0]["videos"], [CHANNEL["videos"][4]["id"]])
        self.assertNotIn("جثة", seen[0])

    def test_invented_quote_or_number_drops_the_idea(self):
        for fact in ({"article": 1, "quote": "Le prix du kilo est de 90 dirhams partout", "fact": "90 درهم"},
                     {"article": 1, "quote": "Le prix du kilo est passe de 12 a 18 dirhams", "fact": "طلع ل 25 درهم"},
                     {"article": 0, "quote": "Le prix du kilo est passe de 12 a 18 dirhams", "fact": "18 درهم"},
                     {"article": 4, "quote": "x", "fact": "y"}, "text"):
            self.assertEqual(run(answer(facts=[fact, OTHER]))[0], [])

    def test_number_in_hook_must_be_checked(self):
        self.assertEqual(run(answer(hook="خلصت 77 درهم."))[0][0]["hook"], "")
        self.assertIn("18", run(answer(hook="خلصت 18 درهم."))[0][0]["hook"])

    def test_hook_never_claims_that_he_was_there(self):
        for hook in ("كنت فالسوق مع الناس.", "الصباح، وكنت باقي ناعس.", "هاد القصبة اللي واقفين قدامها."):
            self.assertEqual(run(answer(hook=hook))[0][0]["hook"], "")
        self.assertTrue(run(answer())[0][0]["hook"])

    def test_video_codes_of_the_prompt_do_not_reach_the_site(self):
        self.assertEqual(run(answer(why="كتكمل فيديو إنزكان (V5) مزيان"))[0][0]["why"], "كتكمل فيديو إنزكان مزيان")

    def test_two_ideas_never_start_from_the_same_video(self):
        other = {**PICK, "title": "شكون بنى السوق القديم؟", "question": "تاريخ"}
        made = {**answer(), "title": "شكون بنى السوق القديم؟"}
        self.assertEqual(len(run(made, [other, {**PICK, "title": "فين مشاو الحمالة؟"}])[0]), 1)

    def test_the_channel_comes_first_and_the_next_feast_is_named(self):
        _, seen = run(answer())
        self.assertLess(seen[0].index("ITS VIDEOS"), seen[0].index("<headlines>"))
        self.assertIn("2027-01-14", seen[0])
        self.assertNotIn("2027-05-17", seen[0])

    def test_idea_without_a_video_of_the_channel_is_refused(self):
        for bad in ({"videos": []}, {"videos": ["V999"]}, {"videos": "x"}, {"pillar": "politics"}):
            self.assertEqual(run(answer(), [{**PICK, **bad}])[0], [])

    def test_same_idea_twice_is_used_once(self):
        self.assertEqual(len(run(answer(), [PICK, PICK])[0]), 1)

    def test_closed_page_and_bad_picks_do_not_crash(self):
        def closed(lang, query):
            raise OSError("HTTP 403")
        self.assertEqual(run(answer(), read=closed)[0], [])
        self.assertEqual(run(answer(), [{"videos": [1]}, "x", {}])[0], [])

    def test_rules_engine_keeps_the_weekly_ideas(self):
        made, _ = run(answer())
        earlier = {"weeks": [{"start": "2027-01-04", "ideas": made}], "weekly": {"ok": True}}
        data = ideas.update([], SIGNALS, earlier, {}, NOW, CHANNEL)
        self.assertEqual(data["weeks"][-1]["ideas"][0]["id"], "w2027-01-04-g1")
        self.assertTrue(data["weekly"]["ok"])


if __name__ == "__main__":
    unittest.main()
