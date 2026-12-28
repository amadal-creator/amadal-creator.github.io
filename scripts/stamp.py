"""Give each CSS and JS link in index.html a tag made from the file's content.

Browsers keep old copies for a while. A new tag makes them load the new file at once.
Run this after changing anything in assets/: python scripts/stamp.py
"""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def stamp(html: str) -> str:
    def tag(match):
        digest = hashlib.sha256((ROOT / match[2]).read_bytes()).hexdigest()[:10]
        return f'{match[1]}{match[2]}?v={digest}"'
    return re.sub(r'((?:src|href)=")(assets/[\w./-]+\.(?:js|css))(?:\?v=\w+)?"', tag, html)


if __name__ == "__main__":
    page = ROOT / "index.html"
    page.write_text(stamp(page.read_text(encoding="utf8")), encoding="utf8")
