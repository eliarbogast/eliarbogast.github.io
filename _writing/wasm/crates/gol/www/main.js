import init, { Grid } from "./pkg/gol.js";

const wasm = await init();

const DEMOS = [
  { name: "blinker", label:"Blinker Pattern",     view: [9, 9],   at: [4, 3],   loop: 0 },
  { name: "glider", label: "Glider Pattern",      view: [16, 16], at: [1, 1],   loop: 60 },
  { name: "lwss", label: "'Spaceship' Pattern",        view: [28, 12], at: [4, 22],  loop: 56 },  // moves left, so it starts on the right
  { name: "r-pentomino", label:"R-Pentomino Pattern", view: [40, 40], at: [18, 18], loop: 300 },
];

const marginFor = (loop) => Math.ceil(loop / 2) + 2;
const BOX = 200;   // display size for box

const demos = DEMOS.map(makeDemo);

function makeDemo(cfg) {
  const [vw, vh] = cfg.view;
  const margin = marginFor(cfg.loop);
  const cell = Math.floor(BOX / Math.max(vw, vh));   // pixels per cell for this box
  const fig = document.createElement("figure");
  const canvas = document.createElement("canvas");
  canvas.width = vw * cell;
  canvas.height = vh * cell;
  const label = document.createElement("figcaption");
  fig.append(canvas, label);
  document.getElementById("gallery").append(fig);

  const demo = {
    cfg, vw, vh, margin, cell,label,
    ctx: canvas.getContext("2d"),
    grid: null, generation: 0, paused: false,
  };

  demo.reset = () => {
    demo.grid?.free();   // free the old Rust-side grid
    demo.grid = Grid.new(vw + 2 * margin, vh + 2 * margin);
    demo.grid.place_pattern(cfg.name, margin + cfg.at[0], margin + cfg.at[1]);
    demo.generation = 0;
    draw(demo);
  };

  canvas.addEventListener("click", () => (demo.paused = !demo.paused));
  demo.reset();
  return demo;
}

function draw(d) {
  const { grid, vw, vh, margin, cell, ctx } = d;
  const stride = grid.stride();
  // fresh view each frame: if wasm memory grows, old views stop working
  const cells = new Uint8Array(wasm.memory.buffer, grid.cells(), stride * (grid.height() + 2));

  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(0, 0, vw * cell, vh * cell);
  ctx.fillStyle = "#222";
  for (let r = 0; r < vh; r++) {
    for (let c = 0; c < vw; c++) {
      if (cells[(r + margin + 1) * stride + (c + margin + 1)]) {
        ctx.fillRect(c * cell, r * cell, cell - 1, cell - 1);
      }
    }
  }
  d.label.textContent = `${d.cfg.label} · gen ${d.generation}`;
}
// sets animation speed
const STEPS_PER_SECOND = 4;
let last = 0;
function frame(t) {
  if (t - last >= 1000 / STEPS_PER_SECOND) {
    last = t;
    for (const d of demos) {
      if (d.paused) continue;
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