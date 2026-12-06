// The library's primary seam: a spec goes in, computed geometry comes out.
//
// Nothing here draws. A renderer receives `paths` (links resolved to normalized
// coordinates) plus `width`/`height` and only has to map the unit box into pixels or
// clip space, so placement and scaling are not duplicated per renderer.

import {preprocessSpec} from "./spec/preprocess.js";
import {pointsByConstraints} from "./placers/greedy.js";
import {pointsBySolver} from "./placers/solver/index.js";
import {normalizePoints} from "./normalize.js";

const placers = {
  greedy: pointsByConstraints,
  solver: pointsBySolver,
  // Same solver, warm-started from the greedy placer's guess instead of the canonical
  // layering, so the two can be compared on identical seeds.
  "solver-warm": (spec, opts) => pointsBySolver(spec, {...opts, options: {...opts?.options, init: "greedy"}}),
};

function resolvePaths(links, points, name) {
  const paths = [];
  const missing = new Set();

  for (const link of links) {
    let run = [];
    for (const id of link.split(",")) {
      const point = points.get(id);
      // A node referenced by a link but never placed would otherwise reach the renderer
      // as `undefined` and become NaN geometry. Break the polyline at the gap instead of
      // closing over it: splicing the point out would draw a stroke between two points
      // the spec never connected.
      if (point === undefined) {
        missing.add(id);
        if (run.length > 1) paths.push(run);
        run = [];
        continue;
      }
      run.push(point);
    }
    if (run.length > 1) paths.push(run);
  }

  if (missing.size > 0) {
    console.warn(
      `glyph ${name ?? "(unnamed)"}: ${[...missing].join(", ")} referenced by links but not placed; ` +
        `those links were split at the gap, not joined across it.`
    );
  }

  return paths;
}

function resolvePlacer(placer) {
  if (typeof placer === "function") return placer;
  const found = placers[placer];
  if (!found) {
    throw new Error(`Unknown placer "${placer}". Known placers: ${Object.keys(placers).join(", ")}.`);
  }
  return found;
}

// Compute `count` variants of one spec. The spec is preprocessed once and the placer is
// called `count` times against the shared `random`, so variants differ while staying
// reproducible for a given seed.
function glyphs(spec, count = 1, {random, placer = "greedy", debug = false, options = {}} = {}) {
  if (typeof random !== "function") {
    throw new TypeError("glyphs() requires a `random(min, max)` function.");
  }

  const processed = preprocessSpec(spec);
  const place = resolvePlacer(placer);
  const results = [];

  for (let i = 0; i < count; i++) {
    const placed = place(processed, {random, debug, options});
    const {points, width, height} = normalizePoints(placed);
    results.push({
      name: spec.name,
      points,
      paths: resolvePaths(processed.links, points, spec.name),
      width,
      height,
      report: placed.report,
    });
  }

  return results;
}

function glyph(spec, options = {}) {
  return glyphs(spec, 1, options)[0];
}

export {glyph, glyphs, placers};
