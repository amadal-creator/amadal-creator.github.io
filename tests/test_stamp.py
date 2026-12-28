import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from stamp import stamp


class Stamp(unittest.TestCase):
    def test_page_links_the_current_files(self):
        html = (ROOT / "index.html").read_text(encoding="utf8")
        self.assertEqual(html, stamp(html), "run: python scripts/stamp.py")
        self.assertEqual(html.count("?v="), 6)


if __name__ == "__main__":
    unittest.main()
