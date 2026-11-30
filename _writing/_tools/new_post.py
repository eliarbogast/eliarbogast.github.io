"""Start a new post from posts/_template.

    python _tools/new_post.py "Cellular automata, explained"
    python _tools/new_post.py "Cellular automata, explained" --slug ca-explainer

Creates posts/<slug>/index.qmd with the title and today's date filled in,
marked as a draft (drafts are left out of the listing until you remove `draft: true`).
"""
from __future__ import annotations

import argparse
import datetime as dt
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = ROOT / "posts" / "_template"


def slugify(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("title")
    ap.add_argument("--slug")
    args = ap.parse_args()

    slug = args.slug or slugify(args.title)
    dest = ROOT / "posts" / slug
    if dest.exists():
        raise SystemExit(f"{dest} already exists")
    shutil.copytree(TEMPLATE, dest)

    qmd = dest / "index.qmd"
    text = qmd.read_text(encoding="utf-8")
    text = text.replace("{{TITLE}}", args.title.replace('"', '\\"'))
    text = text.replace("{{DATE}}", dt.date.today().isoformat())
    text = text.replace("{{SLUG}}", slug)
    qmd.write_text(text, encoding="utf-8")
    print(f"created {qmd.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
