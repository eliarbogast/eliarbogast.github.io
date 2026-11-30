#!/usr/bin/env python3
"""Build helper for eliarbogast.com/writing.

    python _tools/build.py            # wasm (if Rust is installed) + render the site into ../writing
    python _tools/build.py wasm       # compile every crate in wasm/crates -> components/wasm/<name>/
    python _tools/build.py render     # quarto render only
    python _tools/build.py preview    # live-reloading preview (quarto preview)
    python _tools/build.py drafts     # render everything INCLUDING drafts into ../writing-drafts (gitignored)

Needs: Quarto on PATH for render/preview. For `wasm`: rustup's `wasm32-unknown-unknown` target and a
`wasm-bindgen` CLI whose version matches the crates' wasm-bindgen (this script tells you the exact command).
Standard library only. Compiled WASM is committed, so computers without Rust can still render.
"""
from __future__ import annotations

import re
import shutil
import subprocess
import sys
import tomllib
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent          # _writing/
WASM = SRC / "wasm"
CRATES = WASM / "crates"
OUT = SRC / "components" / "wasm"
TARGET = "wasm32-unknown-unknown"


def run(cmd, **kw):
    print("+", " ".join(map(str, cmd)))
    subprocess.run(cmd, check=True, **kw)


def need(tool, hint):
    if not shutil.which(tool):
        sys.exit(f"error: `{tool}` not found. {hint}")


def locked_version(pkg):
    lock = WASM / "Cargo.lock"
    if not lock.exists():
        return None
    for p in tomllib.loads(lock.read_text())["package"]:
        if p["name"] == pkg:
            return p["version"]


def build_wasm():
    need("cargo", "Install Rust from https://rustup.rs, or skip this step (compiled WASM is already committed).")
    need("wasm-bindgen", "Run: cargo install wasm-bindgen-cli --locked")
    crates = sorted(p for p in CRATES.iterdir() if (p / "Cargo.toml").exists())
    if not crates:
        sys.exit(f"no crates found in {CRATES}")

    run(["rustup", "target", "add", TARGET]) if shutil.which("rustup") else None
    run(["cargo", "build", "--release", "--target", TARGET, "--manifest-path", str(WASM / "Cargo.toml")])

    want = locked_version("wasm-bindgen")
    have = re.search(r"(\d+\.\d+\.\d+)", subprocess.check_output(["wasm-bindgen", "--version"], text=True)).group(1)
    if want and want != have:
        sys.exit(f"wasm-bindgen CLI is {have} but the crates use {want}. Run:\n"
                 f"  cargo install wasm-bindgen-cli --version {want} --locked")

    for crate in crates:
        name = tomllib.loads((crate / "Cargo.toml").read_text())["package"]["name"]
        lib = name.replace("-", "_")
        wasm = WASM / "target" / TARGET / "release" / f"{lib}.wasm"
        out = OUT / lib
        shutil.rmtree(out, ignore_errors=True)
        run(["wasm-bindgen", "--target", "web", "--no-typescript", "--out-dir", str(out), str(wasm)])
        out_wasm = out / f"{lib}_bg.wasm"
        if shutil.which("wasm-opt"):
            run(["wasm-opt", "-Oz", "-o", str(out_wasm), str(out_wasm)])
        print(f"  {lib}: {out_wasm.stat().st_size / 1024:.0f} KiB -> {out.relative_to(SRC)}")


def quarto(*args):
    need("quarto", "Install from https://quarto.org/docs/get-started/")
    run(["quarto", *args], cwd=SRC)


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "all"
    if cmd == "wasm":
        build_wasm()
    elif cmd == "render":
        quarto("render")
    elif cmd == "preview":
        quarto("preview")
    elif cmd == "drafts":
        quarto("render", "--profile", "drafts")
        print("\nDrafts rendered to ../writing-drafts (not committed). Serve it with: python3 -m http.server -d ../writing-drafts")
    elif cmd == "all":
        if shutil.which("cargo") and shutil.which("wasm-bindgen"):
            build_wasm()
        else:
            print("(skipping wasm build: Rust or wasm-bindgen not installed; using committed build)")
        quarto("render")
        print("\nRendered to ../writing. Commit it (and _freeze/) and push.")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
