"""Build the hero-proposal prototype from the live index.html.

Swaps the #home article for hero-article.html, adds hero.css/hero.js and a variant
switcher, and rewrites asset paths with a prefix.

    python _proposals/hero/build.py            # -> _proposals/hero/index.html (open from repo, paths ../../)
    python _proposals/hero/build.py --flat OUT # -> OUT with root-relative paths (for publishing elsewhere)
"""
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]


def build(prefix: str, local: str) -> str:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    article = (HERE / "hero-article.html").read_text(encoding="utf-8")
    html, n = re.subn(r'\t*<article id="home".*?</article>\n', lambda m: article, html, count=1, flags=re.S)
    assert n == 1, "could not find the #home article"
    html = re.sub(r'(href|src)="(assets/|images/|cv/|pinball/)', lambda m: f'{m[1]}="{prefix}{m[2]}', html)
    html = html.replace("<title>The Site of Eli</title>", "<title>Hero proposals · The Site of Eli</title>")
    html = html.replace("</head>", f'\t<link rel="stylesheet" href="{local}hero.css" />\n\t</head>', 1)
    switch = (
        '\t\t<div class="proto-switch" role="group" aria-label="Design variant">'
        '<button data-v="orbit">1 Orbit</button><button data-v="hive">2 Hive</button>'
        '<button data-v="cells">3 Cells</button></div>\n'
    )
    html = html.replace('<body class="is-preload">\n', '<body class="is-preload">\n' + switch, 1)
    html = html.replace("\t</body>", f'\t\t<script src="{local}hero.js"></script>\n\t</body>', 1)
    return html


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--flat":
        Path(sys.argv[2]).write_text(build("", ""), encoding="utf-8")
    else:
        (HERE / "index.html").write_text(build("../../", ""), encoding="utf-8")
