// <gol-box pattern="glider" fps="10"></gol-box>
//
// A live Game of Life box backed by the Rust crate in wasm/crates/gol.
// This file is only the HTML-tag wrapper; the simulation lives in the crate.
// Rebuild the crate with:  python _tools/build.py wasm
//
// Uses the crate's API: Grid.from_pattern(name), grid.step(), grid.width(),
// grid.height(), grid.stride(), grid.cells() (pointer; padded by one dead ring),
// grid.free(), and pattern_kind(name).
//
// To make a new embed: copy this file, change the crate name passed to loadWasm(),
// and register the new tag in components/index.js.
import { loadWasm, onVisible, cssVar, showError } from "./wasm.js";

class GolBox extends HTMLElement {
  async connectedCallback() {
    if (this._ready) return;
    this._ready = true;
    const name = this.getAttribute("pattern") || "glider";

    let wasm;
    try {
      wasm = await loadWasm("gol");
    } catch (err) {
      showError(this, "gol-box", "WASM package not found. Run <code>python _tools/build.py wasm</code>.");
      console.error(err);
      return;
    }
    const { Grid, pattern_kind } = wasm.mod;

    this.innerHTML = `
      <canvas style="cursor:pointer"></canvas>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:.5rem">
        <span><b>${name}</b> <small style="opacity:.6">${pattern_kind(name) ?? ""}</small></span>
        <button type="button">reset</button>
      </div>`;
    const canvas = this.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const ALIVE = cssVar("--alive", "#dc8a6c");
    const DEAD = cssVar("--dead", "#11110e");
    const CELL = 8;

    let grid = null;
    const load = () => {
      grid?.free();
      grid = Grid.from_pattern(name);
      if (!grid) {
        showError(this, "gol-box", `unknown pattern "${name}"`);
        return;
      }
      canvas.width = grid.width() * CELL;
      canvas.height = grid.height() * CELL;
      draw();
    };
    const draw = () => {
      const w = grid.width(), h = grid.height(), stride = grid.stride();
      // Recreate the view each frame: if wasm memory grows, old views go stale.
      const cells = new Uint8Array(wasm.memory.buffer, grid.cells(), stride * (h + 2));
      ctx.fillStyle = DEAD;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = ALIVE;
      for (let r = 0; r < h; r++)
        for (let c = 0; c < w; c++)
          if (cells[(r + 1) * stride + (c + 1)]) ctx.fillRect(c * CELL, r * CELL, CELL - 1, CELL - 1);
    };

    let paused = false, visible = false, last = 0;
    canvas.addEventListener("click", () => (paused = !paused));
    this.querySelector("button").addEventListener("click", load);
    onVisible(this, (v) => (visible = v));
    load();

    const fps = Number(this.getAttribute("fps") || 10);
    const tick = (now) => {
      if (grid && visible && !paused && now - last >= 1000 / fps) {
        last = now;
        grid.step();
        draw();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

customElements.define("gol-box", GolBox);
