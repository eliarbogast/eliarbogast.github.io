// <gol-box pattern="glider"></gol-box>
//
// A live Game of Life box backed by the Rust crate in wasm/crates/gol (a work in progress; this file only
// depends on its public API: Grid.new(w, h), grid.place_pattern(name, top, left), grid.step(),
// grid.width()/height()/stride(), grid.cells() pointer (padded by one dead ring), grid.free()).
// Rebuild the crate with:  python _tools/build.py wasm
//
// Attributes (all optional; patterns have presets taken from the crate's www/main.js):
//   view="W,H"   visible window in cells          at="ROW,COL"   pattern's top-left corner inside the view
//   loop="N"     restart after N generations (0 = never)           fps="4"   generations per second
//
// The grid is bigger than the view by a hidden margin, so nothing in the view ever meets a wall. Signals
// travel at most 1 cell/generation, so margin >= loop/2 keeps the view identical to an infinite plane for
// the whole loop.
//
// To make a new embed: copy this file, change the crate name passed to loadWasm(), and register the new
// tag in components/index.js.
import { loadWasm, onVisible, onThemeChange, cssVar, showError } from "./wasm.js";

const PRESETS = {
  blinker:       { view: [9, 9],   at: [4, 3],   loop: 0 },
  glider:        { view: [16, 16], at: [1, 1],   loop: 60 },
  lwss:          { view: [28, 12], at: [4, 22],  loop: 56 },   // moves left, so it starts on the right
  "r-pentomino": { view: [40, 40], at: [18, 18], loop: 300 },
};
const LABELS = { blinker: "Blinker", glider: "Glider", lwss: "Spaceship", "r-pentomino": "R-pentomino" };
const BOX = 360;   // display size in px of the longer side

const pair = (s) => s?.split(",").map(Number);

class GolBox extends HTMLElement {
  async connectedCallback() {
    if (this._ready) return;
    this._ready = true;
    const name = this.getAttribute("pattern") || "glider";
    const preset = PRESETS[name] ?? PRESETS.glider;
    const [vw, vh] = pair(this.getAttribute("view")) ?? preset.view;
    const at = pair(this.getAttribute("at")) ?? preset.at;
    const loop = Number(this.getAttribute("loop") ?? preset.loop);
    const fps = Number(this.getAttribute("fps") || 4);
    const margin = Math.ceil(loop / 2) + 2;

    let wasm;
    try {
      wasm = await loadWasm("gol");
    } catch (err) {
      showError(this, "gol-box", "WASM package not found. Run <code>python _tools/build.py wasm</code>.");
      console.error(err);
      return;
    }
    const { Grid } = wasm.mod;

    this.innerHTML = `
      <canvas style="cursor:pointer"></canvas>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:.5rem">
        <span><b>${LABELS[name] ?? name}</b> <small class="gen" style="opacity:.6"></small></span>
        <button type="button">reset</button>
      </div>`;
    const canvas = this.querySelector("canvas");
    const genLabel = this.querySelector(".gen");
    const ctx = canvas.getContext("2d");
    let ALIVE, DEAD;
    const readColors = () => { ALIVE = cssVar("--alive", "#dc8a6c"); DEAD = cssVar("--dead", "#11110e"); };
    readColors();
    const cell = Math.max(1, Math.floor(BOX / Math.max(vw, vh)));   // pixels per cell
    canvas.width = vw * cell;
    canvas.height = vh * cell;

    let grid = null, generation = 0;
    const load = () => {
      grid?.free();                                   // release the old Rust-side Grid
      grid = Grid.new(vw + 2 * margin, vh + 2 * margin);
      if (!grid.place_pattern(name, margin + at[0], margin + at[1])) {
        showError(this, "gol-box", `unknown pattern "${name}"`);
        grid.free();
        grid = null;
        return;
      }
      generation = 0;
      draw();
    };
    const draw = () => {
      const h = grid.height(), stride = grid.stride();
      // Recreate the view each frame: if wasm memory grows, old views go stale.
      const cells = new Uint8Array(wasm.memory.buffer, grid.cells(), stride * (h + 2));
      ctx.fillStyle = DEAD;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = ALIVE;
      for (let r = 0; r < vh; r++)
        for (let c = 0; c < vw; c++)
          // +1 skips the padding ring, +margin skips the hidden part of the grid
          if (cells[(r + margin + 1) * stride + (c + margin + 1)])
            ctx.fillRect(c * cell, r * cell, cell - 1, cell - 1);
      genLabel.textContent = `gen ${generation}`;
    };

    let paused = false, visible = false, last = 0;
    canvas.addEventListener("click", () => (paused = !paused));
    this.querySelector("button").addEventListener("click", load);
    onVisible(this, (v) => (visible = v));
    onThemeChange(() => { readColors(); if (grid) draw(); });   // light/dark toggle
    load();

    const tick = (now) => {
      if (grid && visible && !paused && now - last >= 1000 / fps) {
        last = now;
        if (loop && generation >= loop) load();
        else {
          grid.step();
          generation++;
          draw();
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

customElements.define("gol-box", GolBox);
