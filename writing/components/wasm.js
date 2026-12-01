// Shared helpers for figure components. Import from any component:
//   import { loadWasm, onVisible, onThemeChange, cssVar, showError } from "./wasm.js";

/** Load a compiled Rust crate once and share it between every figure on the page.
 *  `name` is the crate's lib name; build output lives in components/wasm/<name>/<name>.js
 *  (made by `python _tools/build.py wasm`). Resolves to { mod, memory }. */
const cache = new Map();
export function loadWasm(name) {
  if (!cache.has(name)) {
    cache.set(
      name,
      import(new URL(`./wasm/${name}/${name}.js`, import.meta.url)).then(async (mod) => {
        const exports = await mod.default();
        return { mod, memory: exports.memory };
      }),
    );
  }
  return cache.get(name);
}

/** Call `cb(isVisible)` whenever the element scrolls into/out of view, so figures can pause off screen. */
export function onVisible(el, cb) {
  new IntersectionObserver(([e]) => cb(e.isIntersecting)).observe(el);
}

/** Read a CSS custom property from :root (colours are shared across figures; see theme.scss). */
export function cssVar(name, fallback) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/** Call `cb()` after the light/dark toggle flips the theme (Quarto changes classes on <body>/<html> and swaps
 *  stylesheets), so canvas figures can re-read --alive/--dead and redraw. */
export function onThemeChange(cb) {
  const fire = () => requestAnimationFrame(() => requestAnimationFrame(cb));   // wait for the new CSS to apply
  const obs = new MutationObserver(fire);
  obs.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-bs-theme"] });
}

/** Replace a component's contents with a visible error message. */
export function showError(el, tag, msg) {
  el.innerHTML = `<p class="wasm-error">${tag}: ${msg}</p>`;
}
