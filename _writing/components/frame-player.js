// <frame-player src="frames/run.json" fps="10" loop></frame-player>
//
// Plays back frames exported from Python with _tools/frames.py (export_frames).
// Works for anything that is a stack of 2D grids: GoL runs, NCA growth, Lenia,
// information-dynamics maps. Values are 0..255 and get shaded between the
// --dead and --alive CSS colors.
//
// Attributes: src (required), fps (default 10), loop, autoplay (default on).

import { onVisible, onThemeChange, cssVar as css, showError } from "./wasm.js";

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

class FramePlayer extends HTMLElement {
  async connectedCallback() {
    if (this._ready) return;
    this._ready = true;
    this.innerHTML = `
      <canvas style="cursor:pointer"></canvas>
      <div style="display:flex;gap:.5rem;align-items:center;margin-top:.5rem">
        <button type="button">pause</button>
        <input type="range" min="0" value="0" style="flex:1">
        <span>t = 0</span>
      </div>`;
    this.canvas = this.querySelector("canvas");
    this.button = this.querySelector("button");
    this.slider = this.querySelector("input");
    this.label = this.querySelector("span");

    try {
      const res = await fetch(new URL(this.getAttribute("src"), document.baseURI));
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const { t, h, w, data } = await res.json();
      this.t = t; this.h = h; this.w = w;
      this.data = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    } catch (err) {
      showError(this, "frame-player", `couldn't load ${this.getAttribute("src")} (${err.message})`);
      return;
    }

    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.ctx = this.canvas.getContext("2d");
    this.image = this.ctx.createImageData(this.w, this.h);
    const readColors = () => {
      this.dead = hexToRgb(css("--dead", "#11110e"));
      this.alive = hexToRgb(css("--alive", "#dc8a6c"));
    };
    readColors();
    onThemeChange(() => { readColors(); this.show(this.frame); });   // light/dark toggle
    this.slider.max = this.t - 1;
    this.frame = 0;
    this.playing = this.getAttribute("autoplay") !== "false";
    this.fps = Number(this.getAttribute("fps") || 10);

    const toggle = () => {
      this.playing = !this.playing;
      if (this.playing && this.frame === this.t - 1) this.show(0);   // replay from the start
      this.button.textContent = this.playing ? "pause" : "play";
    };
    this.button.addEventListener("click", toggle);
    this.canvas.addEventListener("click", toggle);
    this.slider.addEventListener("input", () => this.show(Number(this.slider.value)));
    if (!this.playing) this.button.textContent = "play";

    // Don't animate figures that are scrolled off screen.
    this.visible = false;
    onVisible(this, (v) => (this.visible = v));

    this.show(0);
    let last = 0;
    const tick = (now) => {
      if (this.playing && this.visible && now - last >= 1000 / this.fps) {
        last = now;
        let next = this.frame + 1;
        if (next >= this.t) {
          if (this.hasAttribute("loop")) next = 0;
          else {
            next = this.frame;           // stop on the last frame
            this.playing = false;
            this.button.textContent = "play";
          }
        }
        this.show(next);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  show(i) {
    this.frame = i;
    const n = this.w * this.h;
    const px = this.image.data;
    const [dr, dg, db] = this.dead, [ar, ag, ab] = this.alive;
    for (let k = 0; k < n; k++) {
      const v = this.data[i * n + k] / 255;
      px[4 * k] = dr + (ar - dr) * v;
      px[4 * k + 1] = dg + (ag - dg) * v;
      px[4 * k + 2] = db + (ab - db) * v;
      px[4 * k + 3] = 255;
    }
    this.ctx.putImageData(this.image, 0, 0);
    this.slider.value = i;
    this.label.textContent = `t = ${i}`;
  }
}

customElements.define("frame-player", FramePlayer);
