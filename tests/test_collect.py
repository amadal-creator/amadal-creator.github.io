import datetime as dt
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import collect  # noqa: E402

NOW = dt.datetime(2026, 12, 28, 18, tzinfo=dt.timezone.utc)
FEED = {"id": "f", "name": "F", "region": "maroc", "lang": "ar", "url": "https://example.org/feed", "hosts": ["example.org"]}
TREND = {"id": "t", "name": "T", "region": "maroc", "geo": "MA"}


def rss(*items):
    body = "".join(f"<item><title>{t}</title><link>{u}</link><pubDate>{d}</pubDate></item>" for t, u, d in items)
    return f'<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>{body}</channel></rss>'.encode()


TODAY = "Mon, 28 Dec 2026 10:00:00 +0000"


class Parsing(unittest.TestCase):
    def test_feed_text_is_cleaned(self):
        items = collect.parse_feed(rss(
            ("&lt;script&gt;alert(1)&lt;/script&gt; خبر", "http://example.org/a?utm=1", TODAY),
            ("bad", "javascript:alert(1)", TODAY)), FEED, NOW)
        self.assertEqual(len(items), 1)
        self.assertNotIn("<", items[0]["title"])
        self.assertEqual(items[0]["url"], "https://example.org/a")

    def test_broken_answers_are_refused(self):
        for body in (b"", b"<html>blocked</html>", b"<rss><channel></channel></rss>"):
            with self.assertRaises(collect.SourceError):
                collect.parse_feed(body, FEED, NOW)
            with self.assertRaises(collect.SourceError):
                collect.parse_trends(body, TREND, NOW)

    def test_entities_are_refused(self):
        with self.assertRaises(collect.SourceError):
            collect.parse_trends(b'<!DOCTYPE x [<!ENTITY a "b">]><rss/>', TREND, NOW)

    def test_trend_keeps_the_bucket_as_given(self):
        body = (b'<rss xmlns:ht="https://trends.google.com/trending/rss"><channel><item><title>q</title>'
                b'<ht:approx_traffic>500+</ht:approx_traffic><pubDate>Mon, 28 Dec 2026 02:00:00 -0800</pubDate>'
                b'<ht:news_item><ht:news_item_title>n</ht:news_item_title><ht:news_item_url>https://n.example/1'
                b'</ht:news_item_url></ht:news_item></item></channel></rss>')
        item = collect.parse_trends(body, TREND, NOW)[0]
        self.assertEqual((item["volume"], item["published"]), ("500+", "2026-12-28T10:00:00Z"))
        self.assertEqual(item["news"][0]["url"], "https://n.example/1")


class Network(unittest.TestCase):
    def test_only_listed_public_https_hosts(self):
        for url in ("http://example.org/", "https://evil.example/", "https://example.org:8443/", "https://a@example.org/"):
            with self.assertRaises(collect.SourceError):
                collect.check_url(url, ["example.org"])
        with mock.patch("socket.getaddrinfo", return_value=[(2, 1, 6, "", ("127.0.0.1", 443))]):
            with self.assertRaises(collect.SourceError):
                collect.check_url("https://example.org/", ["example.org"])


class Merge(unittest.TestCase):
    def run_merge(self, previous, result, now=NOW):
        return collect.merge(previous, {"f": result}, [FEED], now, 7, 40)

    def test_failure_keeps_last_good_data(self):
        good = self.run_merge({}, collect.parse_feed(rss(("خبر", "https://example.org/a", TODAY)), FEED, NOW))
        later = NOW + dt.timedelta(hours=10)
        after = self.run_merge(good, collect.SourceError("HTTP 503"), later)
        self.assertEqual(len(after["items"]), 1)
        self.assertEqual(after["collected_at"], good["collected_at"])
        self.assertEqual(after["sources"][0]["error"], "HTTP 503")
        self.assertEqual(after["sources"][0]["last_ok"], collect.stamp(NOW))
        self.assertFalse(collect.valid(self.run_merge({}, collect.SourceError("x"))))

    def test_old_items_leave_and_copies_collapse(self):
        items = collect.parse_feed(rss(("خبر واحد", "https://example.org/a", TODAY), ("خبر  واحد!", "https://example.org/b", TODAY),
                                       ("قديم", "https://example.org/c", "Mon, 07 Dec 2026 10:00:00 +0000")), FEED, NOW)
        self.assertEqual(len(self.run_merge({}, items)["items"]), 1)

    def test_since_is_the_first_real_run(self):
        first = self.run_merge({}, collect.parse_feed(rss(("a", "https://example.org/a", TODAY)), FEED, NOW))
        second = self.run_merge(first, collect.SourceError("x"), NOW + dt.timedelta(days=1))
        self.assertEqual(second["since"], collect.stamp(NOW))


if __name__ == "__main__":
    unittest.main()
