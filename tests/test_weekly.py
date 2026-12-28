import datetime as dt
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
                     for n, t in enumerate(["ثمن البصلة طلع", "جثة فواد", "الكتب القديمة رجعات"])],
           "sources": [{"id": "hespress", "name": "هسبريس"}], "collected_at": "2027-01-04T07:00:00Z"}
WEEK = {"weeks": [{"start": "2027-01-04", "ideas": []}]}


def answer(**more):
    return {"title": "علاش البصلة غلات؟", "question": "شكون كيربح فالبصلة؟", "why": "كلشي كيشريها", "scene": "food", "method": "moment",
            "hook": "كنت فالسوق.", "titles": ["بصلة"], "steps": ["سير للسوق"],
            "facts": [{"article": 1, "quote": "Le prix du kilo est passe de 12 a 18 dirhams", "fact": "الثمن طلع من 12 ل 18 درهم"}], **more}


def run(made, picks=None, read=lambda url, hosts: ARTICLE):
    seen = []

    def ask(prompt, key, names):
        seen.append(prompt)
        if "Pick 6" in prompt:
            return {"ideas": picks or [{"items": [1], "title": "علاش البصلة غلات؟", "question": "شكون كيربح؟"}]}
        return made
    return weekly.build(SIGNALS, WEEK, {}, {"hespress": ["www.hespress.com"]}, "k", NOW, ["food", "archive"], ask=ask, read=read), seen


class Weekly(unittest.TestCase):
    def test_checked_fact_is_kept_with_its_link_and_without_the_quote(self):
        made, seen = run(answer())
        self.assertEqual(made[0]["facts"], [{"title": "هسبريس: ثمن البصلة طلع", "url": "https://www.hespress.com/0", "fact": "الثمن طلع من 12 ل 18 درهم"}])
        self.assertEqual((made[0]["origin"], made[0]["scene"]), ("weekly", "food"))
        self.assertNotIn("جثة", seen[0])

    def test_invented_quote_or_number_drops_the_idea(self):
        for fact in ({"article": 1, "quote": "Le prix du kilo est de 90 dirhams partout", "fact": "90 درهم"},
                     {"article": 1, "quote": "Le prix du kilo est passe de 12 a 18 dirhams", "fact": "طلع ل 25 درهم"},
                     {"article": 0, "quote": "Le prix du kilo est passe de 12 a 18 dirhams", "fact": "18 درهم"},
                     {"article": 4, "quote": "x", "fact": "y"}, "text"):
            self.assertEqual(run(answer(facts=[fact]))[0], [])

    def test_number_in_hook_must_be_checked(self):
        self.assertEqual(run(answer(hook="خلصت 77 درهم."))[0][0]["hook"], "")
        self.assertIn("18", run(answer(hook="خلصت 18 درهم."))[0][0]["hook"])

    def test_same_idea_twice_is_used_once(self):
        pick = {"items": [1], "title": "علاش البصلة غلات؟", "question": "شكون كيربح؟"}
        self.assertEqual(len(run(answer(), [pick, pick])[0]), 1)

    def test_closed_article_and_bad_picks_do_not_crash(self):
        def closed(url, hosts):
            raise weekly.SourceError("HTTP 403")
        self.assertEqual(run(answer(), read=closed)[0], [])
        self.assertEqual(run(answer(), [{"items": [99]}, {"items": "x", "title": 3}, {}])[0], [])

    def test_article_text_leaves_out_scripts_and_menus(self):
        text = weekly.article_text(("<nav><p>" + "menu " * 20 + "</p></nav><script>var a='<p>x</p>'</script><p>" + "كلام " * 20 + "</p>").encode())
        self.assertTrue(text.startswith("كلام") and "menu" not in text)

    def test_rules_engine_keeps_the_weekly_ideas(self):
        made, _ = run(answer())
        earlier = {"weeks": [{"start": "2027-01-04", "ideas": made}], "weekly": {"ok": True}}
        data = ideas.update([], SIGNALS, earlier, {}, NOW)
        self.assertEqual(data["weeks"][-1]["ideas"][0]["id"], "w2027-01-04-g1")
        self.assertTrue(data["weekly"]["ok"])


if __name__ == "__main__":
    unittest.main()
