#!/usr/bin/env python3
"""Collect Google Trends "Trending Now" RSS and permitted news feeds into one JSON file.

The snapshot pattern (validate first, keep the previous good data, say what failed)
follows TrendScopeAI (MIT) and osmosfeed (MIT). No code of theirs is copied.

Only headlines, links, source names and dates are stored. Article text is never stored.
"""
from __future__ import annotations

import argparse
import calendar
import datetime as dt
import hashlib
import html
import ipaddress
import json
import re
import socket
import sys
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from pathlib import Path

import feedparser

ROOT = Path(__file__).resolve().parents[1]
AGENT = "AmadalCreatorsBot/2.0"
MAX_BYTES = 4_000_000
TIMEOUT = 25
TRENDS_HOSTS = ["trends.google.com"]
UTC = dt.timezone.utc


class SourceError(Exception):
    """A source that could not be used. The message is shown to the site's owner."""


def stamp(value: dt.datetime) -> str:
    return value.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_stamp(value: str) -> dt.datetime:
    return dt.datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)


def clean(value: object, limit: int = 240) -> str:
    text = html.unescape(re.sub(r"<[^>]*>", " ", html.unescape(str(value or ""))))
    text = re.sub(r"[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]", " ", text)
    return re.sub(r"\s+", " ", text).strip()[:limit]


def item_id(*parts: str) -> str:
    return hashlib.sha256("|".join(parts).encode()).hexdigest()[:12]


# ---------- network ----------
def check_url(url: str, hosts: list[str]) -> None:
    parts = urllib.parse.urlsplit(url)
    if parts.scheme != "https" or parts.hostname not in hosts or parts.port not in (None, 443) or parts.username:
        raise SourceError(f"address not allowed: {url[:120]}")
    for info in socket.getaddrinfo(parts.hostname, 443, proto=socket.IPPROTO_TCP):
        if not ipaddress.ip_address(info[4][0]).is_global:
            raise SourceError(f"private address refused: {parts.hostname}")


class SafeRedirects(urllib.request.HTTPRedirectHandler):
    def __init__(self, hosts: list[str]):
        self.hosts = hosts

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check_url(newurl, self.hosts)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download(url: str, hosts: list[str], accept: str = "application/rss+xml, application/atom+xml, application/xml, text/xml") -> bytes:
    check_url(url, hosts)
    opener = urllib.request.build_opener(SafeRedirects(hosts))
    request = urllib.request.Request(url, headers={"User-Agent": AGENT, "Accept": accept})
    try:
        with opener.open(request, timeout=TIMEOUT) as response:
            body = response.read(MAX_BYTES + 1)
    except urllib.error.HTTPError as exc:
        raise SourceError(f"HTTP {exc.code}") from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise SourceError(f"network: {exc}") from exc
    if len(body) > MAX_BYTES:
        raise SourceError("response too large")
    return body


def robots_allow(url: str, hosts: list[str]) -> bool:
    """Respect robots.txt. A missing file means allowed, as the standard says."""
    parts = urllib.parse.urlsplit(url)
    try:
        body = download(f"https://{parts.hostname}/robots.txt", hosts)
    except SourceError as exc:
        return str(exc) in ("HTTP 404", "HTTP 410")
    rules = urllib.robotparser.RobotFileParser()
    rules.parse(body.decode("utf-8", "replace").splitlines())
    return rules.can_fetch(AGENT, url)


# ---------- parsing ----------
def parse_trends(body: bytes, source: dict, now: dt.datetime) -> list[dict]:
    if b"<!DOCTYPE" in body[:2000].upper() or b"<!ENTITY" in body.upper():
        raise SourceError("unexpected document type")
    try:
        root = ET.fromstring(body)
    except ET.ParseError as exc:
        raise SourceError("not valid RSS") from exc
    name = lambda node: node.tag.rsplit("}", 1)[-1].lower()
    items = []
    for node in root.iter():
        if name(node) != "item":
            continue
        fields = {name(child): clean("".join(child.itertext())) for child in node if name(child) != "news_item"}
        query = fields.get("title", "")
        if not query:
            continue
        news = []
        for child in node:
            if name(child) == "news_item":
                part = {name(x): clean("".join(x.itertext()), 500) for x in child}
                if part.get("news_item_url", "").startswith("https://") and part.get("news_item_title"):
                    news.append({"title": part["news_item_title"][:240], "url": part["news_item_url"],
                                 "source": part.get("news_item_source", "")[:80]})
        published = None
        if fields.get("pubdate"):
            try:
                parsed = parsedate_to_datetime(fields["pubdate"])
                published = stamp(parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC))
            except (TypeError, ValueError):
                pass
        link = "https://trends.google.com/trends/explore?" + urllib.parse.urlencode(
            {"q": query, "geo": source["geo"], "date": "now 7-d"})
        items.append({"id": item_id(source["id"], query.casefold()), "type": "trend", "source": source["id"],
                      "region": source["region"], "title": query, "url": link, "published": published,
                      # Google gives a bucket such as "500+", never an exact count.
                      "volume": fields.get("approx_traffic") or None, "news": news[:3]})
    if not items:
        raise SourceError("no items")
    return items


def parse_feed(body: bytes, source: dict, now: dt.datetime) -> list[dict]:
    feed = feedparser.parse(body, sanitize_html=True, resolve_relative_uris=False)
    items = []
    for entry in feed.entries:
        title, link = clean(entry.get("title")), str(entry.get("link") or "").strip()
        parsed = entry.get("published_parsed") or entry.get("updated_parsed")
        if not title or not re.match(r"https?://[^\s\"'<>]+$", link):
            continue
        link = "https://" + link.split("://", 1)[1]
        link = urllib.parse.urlunsplit(urllib.parse.urlsplit(link)._replace(query="", fragment=""))
        published = dt.datetime.fromtimestamp(calendar.timegm(parsed), UTC) if parsed else None
        if published and published > now + dt.timedelta(hours=3):
            published = None
        items.append({"id": item_id(link), "type": "news", "source": source["id"], "region": source["region"],
                      "lang": source["lang"], "title": title, "url": link,
                      "published": stamp(published) if published else None})
    if not items:
        raise SourceError("no items")
    return items


# ---------- merge ----------
def title_key(title: str) -> str:
    return re.sub(r"[\W_]+", "", title.casefold())


def merge(previous: dict, results: dict[str, list[dict] | SourceError], sources: list[dict],
          now: dt.datetime, window_days: int, max_per_source: int) -> dict:
    """Add new items to the rolling window. A failed source keeps its earlier items."""
    oldest = now - dt.timedelta(days=window_days)
    kept = {item["id"]: item for item in previous.get("items", [])}
    status = {row["id"]: row for row in previous.get("sources", [])}
    rows = []
    for source in sources:
        result = results.get(source["id"])
        row = {"id": source["id"], "name": source["name"], "region": source["region"],
               "type": "trend" if "geo" in source else "news",
               "page": f"https://trends.google.com/trending?geo={source['geo']}" if "geo" in source
               else f"https://{source['hosts'][0]}/",
               "last_ok": status.get(source["id"], {}).get("last_ok"), "ok": False, "error": None, "fetched": 0}
        if isinstance(result, list):
            row.update(ok=True, last_ok=stamp(now), fetched=len(result))
            for item in result[:max_per_source]:
                before = kept.get(item["id"], {})
                days = sorted({*before.get("days", []), now.strftime("%Y-%m-%d")})
                kept[item["id"]] = {**item, "first_seen": before.get("first_seen", stamp(now)),
                                    "last_seen": stamp(now), **({"days": days} if item["type"] == "trend" else {})}
        else:
            row["error"] = str(result or "not checked")[:160]
        rows.append(row)
    known = {source["id"] for source in sources}
    fresh, titles = [], set()
    when = lambda i: (i["last_seen"] if i["type"] == "trend" else i.get("published") or i["first_seen"])
    for item in sorted(kept.values(), key=when, reverse=True):
        if item["source"] not in known or parse_stamp(when(item)) < oldest:
            continue
        key = (item["type"], item["region"] if item["type"] == "trend" else "", item["source"] if item["type"] == "trend" else "",
               title_key(item["title"]))
        if key in titles:
            continue  # the same story syndicated under another link
        titles.add(key)
        fresh.append(item)
    counts: dict[str, int] = {}
    limited = []
    for item in fresh:
        counts[item["source"]] = counts.get(item["source"], 0) + 1
        if counts[item["source"]] <= max_per_source * 2:
            limited.append(item)
    any_ok = any(row["ok"] for row in rows)
    return {"schema": 1, "checked_at": stamp(now),
            "collected_at": stamp(now) if any_ok else previous.get("collected_at"),
            "since": previous.get("since") or stamp(now), "window_days": window_days,
            "sources": rows, "items": limited}


def valid(data: dict) -> bool:
    return (data.get("schema") == 1 and isinstance(data.get("items"), list) and len(data["items"]) > 0
            and all(i.get("id") and i.get("title") and str(i.get("url", "")).startswith("https://") for i in data["items"]))


def read_json(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    temporary.replace(path)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "data" / "signals.json")
    args = parser.parse_args()
    config = read_json(ROOT / "config" / "sources.json")
    now = dt.datetime.now(UTC)
    sources, results = [], {}
    for source in [s for s in config["trends"] + config["feeds"] if s.get("enabled")]:
        sources.append(source)
        try:
            if "geo" in source:
                body = download(f"https://trends.google.com/trending/rss?geo={source['geo']}", TRENDS_HOSTS)
                results[source["id"]] = parse_trends(body, source, now)
            else:
                if not robots_allow(source["url"], source["hosts"]):
                    raise SourceError("robots.txt does not allow this feed, or could not be read")
                results[source["id"]] = parse_feed(download(source["url"], source["hosts"]), source, now)
            print(f"ok    {source['id']}: {len(results[source['id']])} items")
        except Exception as exc:  # one bad source must never stop the others
            results[source["id"]] = exc if isinstance(exc, SourceError) else SourceError(f"{type(exc).__name__}: {exc}")
            print(f"FAIL  {source['id']}: {results[source['id']]}", file=sys.stderr)
    data = merge(read_json(args.out), results, sources, now, config["window_days"], config["max_per_source"])
    if not valid(data):
        print("Nothing usable. The previous file was left as it was.", file=sys.stderr)
        return 1
    write_json(args.out, data)
    print(f"{len(data['items'])} items in the last {config['window_days']} days")
    return 0 if any(row["ok"] for row in data["sources"]) else 1


if __name__ == "__main__":
    raise SystemExit(main())
