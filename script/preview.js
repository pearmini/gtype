// Render a static HTML comparison of the placers, for eyeballing without the dev server.
//
//   node script/preview.js > preview.html
//
// Useful for the "these letters don't look good" work: it puts every placer's output for
// every letter side by side at a fixed seed, so a change's effect is visible at a glance.

import {randomLcg} from "d3";
import {glyphs, alphabet} from "../src/index.js";

const METHODS = ["greedy", "solver", "solver-warm"];
const VARIANTS = 10;
const SIZE = 120;
const PADDING = 14;

function glyphSvg(glyph) {
  const inner = SIZE - PADDING * 2;
  const originX = PADDING + (inner - glyph.width * inner) / 2;
  const originY = PADDING + (inner - glyph.height * inner) / 2;

  const paths = glyph.paths
    .map((path) => {
      const d = path
        .map(([x, y], i) => `${i === 0 ? "M" : "L"}${(originX + x * inner).toFixed(2)},${(originY + y * inner).toFixed(2)}`)
        .join(" ");
      return `<path d="${d}" fill="none" stroke="#e5e5e5" stroke-width="1.5" stroke-linecap="round"/>`;
    })
    .join("");

  // The dashed box shows the glyph's own proportions: before the uniform-scale fix every
  // glyph filled the square exactly, because x and y were scaled independently.
  const box =
    `<rect x="${originX.toFixed(2)}" y="${originY.toFixed(2)}" ` +
    `width="${(glyph.width * inner).toFixed(2)}" height="${(glyph.height * inner).toFixed(2)}" ` +
    `fill="none" stroke="#2a2a2a" stroke-dasharray="2 2"/>`;

  return `<svg width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${box}${paths}</svg>`;
}

function main(seed) {
  const sections = [];

  for (const spec of alphabet) {
    const rows = METHODS.map((method) => {
      const lcg = randomLcg(seed);
      const random = (min, max) => min + (max - min) * lcg();
      const results = glyphs(spec, VARIANTS, {placer: method, random, options: {warn: false}});
      const cells = results.map((g) => `<div class="cell">${glyphSvg(g)}</div>`).join("");
      const aspect = results.map((g) => (g.width / (g.height || 1)).toFixed(2)).join(" ");
      return `<div class="row"><div class="label">${method}<span class="aspect">aspect: ${aspect}</span></div><div class="grid">${cells}</div></div>`;
    }).join("");

    sections.push(`<section><h2>${spec.name}</h2>${rows}</section>`);
  }

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>GType placer comparison</title>
<style>
  body { background:#0f0f0f; color:#e5e5e5; font:13px/1.5 ui-sans-serif,system-ui,sans-serif; margin:0; padding:24px; }
  h1 { font-size:18px; font-weight:600; margin:0 0 4px; }
  .note { color:#888; margin:0 0 24px; }
  section { border-top:1px dashed #333; padding:16px 0; }
  h2 { font-size:15px; margin:0 0 12px; }
  .row { display:flex; align-items:flex-start; gap:16px; margin-bottom:12px; }
  .label { width:170px; flex:none; color:#aaa; font-family:ui-monospace,monospace; }
  .aspect { display:block; color:#666; font-size:11px; }
  .grid { display:flex; flex-wrap:wrap; gap:6px; }
  .cell { background:#161616; border:1px solid #222; border-radius:3px; }
</style></head>
<body>
  <h1>GType placer comparison &mdash; seed ${seed}</h1>
  <p class="note">${VARIANTS} variants per placer. The dashed box is each glyph's own bounding box: it is no longer forced to a square, so differing aspect ratios mean proportions survived.</p>
  ${sections.join("")}
</body></html>`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const flag = process.argv.indexOf("--seed");
  const seed = flag >= 0 ? Number(process.argv[flag + 1]) : 0;
  console.log(main(Number.isFinite(seed) ? seed : 0));
}
