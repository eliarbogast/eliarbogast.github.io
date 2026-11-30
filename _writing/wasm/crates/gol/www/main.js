// Five small Game of Life windows. Each one simulates a larger grid with a
// dead border and draws only a cropped window in the middle, so the walls
// (and anything that reaches them) are never on screen.
//
// Build first:  wasm-pack build --target web --out-dir www/pkg
import init, { Grid, pattern_art, pattern_kind } from "./pkg/gol.js";

const wasm = await init();   // returns the module's exports, incl. linear memory

// view: [width, height] of the visible window, in cells
// at:   "center", or [row, col] of the pattern's top-left corner inside the view
// loop: restart after this many generations (0 = never; for oscillators)
const DEMOS = [
  { name: "pulsar",      view: [17, 17], at: "center", loop: 0 },
  { name: "glider",      view: [16, 16], at: [1, 1],   loop: 60 },
  { name: "lwss",        view: [28, 12], at: [4, 22],  loop: 56 },   // travels left
  { name: "r-pentomino", view: [40, 40], at: "center", loop: 300 },
  { name: "gosper-gun",  view: [44, 32], at: [1, 1],   loop: 240 },  // fires down-right
];

// Signals travel at most 1 cell per generation. Something has to reach the
// wall (margin gens) and the wall's effect has to come back (margin gens),
// so margin >= loop/2 keeps the window identical to an infinite plane for
// the whole loop. (Tested in lib.rs: margin_of_half_the_loop_keeps_the_view_exact.)
const marginFor = (loop) => Math.ceil(loop / 2) + 2;

// Colors as little-endian RGBA packed into one u32: 0xAABBGGRR.
const ALIVE = 0xff222222;
const DEAD = 0xffeaf1f4;     // #f4f1ea

const visibility = new IntersectionObserver((entries) => {
  for (const e of entries) e.target.demo.visible = e.isIntersecting;
});

const demos = DEMOS.map(makeDemo);

function makeDemo(cfg) {
  const [vw, vh] = cfg.view;
  const margin = marginFor(cfg.loop);

  const fig = document.createElement("figure");
  const canvas = document.createElement("canvas");
  canvas.width = vw;                 // one canvas pixel per cell; CSS scales it up
  canvas.height = vh;
  const cap = document.createElement("figcaption");
  cap.innerHTML = `<span><b>${cfg.name}</b> <small>${pattern_kind(cfg.name)}</small></span>`;
  const gen = document.createElement("small");
  cap.append(gen);
  fig.append(canvas, cap);
  document.getElementById("gallery").append(fig);

  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(vw, vh);
  const demo = {
    cfg, vw, vh, margin, ctx, img, gen,
    px: new Uint32Array(img.data.buffer),
    grid: null, generation: 0, paused: false, visible: false,
  };

  demo.reset = () => {
    demo.grid?.free();                           // release the old Rust-side Grid
    demo.grid = Grid.new(vw + 2 * margin, vh + 2 * margin);
    const art = pattern_art(cfg.name);
    if (cfg.at === "center") {
      demo.grid.place_centered(art);             // margins are symmetric, so this centers in the view
    } else {
      demo.grid.place(art, margin + cfg.at[0], margin + cfg.at[1]);
    }
    demo.generation = 0;
    draw(demo);
  };

  canvas.addEventListener("click", () => (demo.paused = !demo.paused));
  fig.demo = demo;
  visibility.observe(fig);
  demo.reset();
  return demo;
}

function draw(d) {
  const { grid, vw, vh, margin, px } = d;
  const stride = grid.stride();
  // Fresh view each frame: if wasm memory grows, older views are detached.
  const cells = new Uint8Array(wasm.memory.buffer, grid.cells(), stride * (grid.height() + 2));
  for (let r = 0; r < vh; r++) {
    // +1 skips the padding ring, +margin skips the hidden part of the grid
    const rowStart = (r + margin + 1) * stride + (margin + 1);
    for (let c = 0; c < vw; c++) {
      px[r * vw + c] = cells[rowStart + c] ? ALIVE : DEAD;
    }
  }
  d.ctx.putImageData(d.img, 0, 0);
  d.gen.textContent = `gen ${d.generation}`;
}

// One shared loop drives every window.
const speed = document.getElementById("speed");
let last = 0;
function frame(t) {
  if (t - last >= 1000 / speed.value) {
    last = t;
    for (const d of demos) {
      if (!d.visible || d.paused) continue;
      if (d.cfg.loop && d.generation >= d.cfg.loop) {
        d.reset();
      } else {
        d.grid.step();
        d.generation++;
        draw(d);
      }
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
