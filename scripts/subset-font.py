"""Build the bundled Noto Sans SC subset: python scripts/subset-font.py source.ttf."""

import base64
import io
import sys
from pathlib import Path

from fontTools import subset


root = Path(__file__).resolve().parents[1]
sources = [root / "index.html", *root.glob("games/*/*.html"), *root.glob("games/*/*.js")]
characters = set(range(32, 127))
for source in sources:
    characters.update(ord(char) for char in source.read_text(encoding="utf-8") if ord(char) >= 160)

options = subset.Options()
font = subset.load_font(sys.argv[1], options)
subsetter = subset.Subsetter(options=options)
subsetter.populate(unicodes=characters)
subsetter.subset(font)
font.flavor = "woff2"
binary = io.BytesIO()
font.save(binary)
encoded = base64.b64encode(binary.getvalue()).decode("ascii")
(root / "shared" / "font.css").write_text(
    '@font-face {\n  font-family: "Pocket CJK";\n  font-weight: 100 900;\n'
    '  font-display: swap;\n  src: url(data:font/woff2;base64,' + encoded + ') format("woff2");\n}\n',
    encoding="utf-8",
)
