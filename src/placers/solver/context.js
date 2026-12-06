// The shared state every rule reads: point indices, canonical targets, current margins.

import {layerTargets} from "./layering.js";

const DEFAULT_MARGIN_FRACTION = 0.35;
const MIN_MARGIN = 1e-3;

// `jitter` perturbs each point's canonical target, which is what makes variants differ.
// Draws happen in node order, x then y, so a given `random` stream is reproducible.
function makeContext(spec, nodes, {marginFraction = DEFAULT_MARGIN_FRACTION, random, jitter = 0} = {}) {
  const indexById = new Map(nodes.map((id, i) => [id, i]));
  const layers = layerTargets(nodes, spec.constraints?.position ?? []);
  const targets = new Float64Array(2 * nodes.length);

  const jittering = jitter > 0 && typeof random === "function";
  for (let i = 0; i < nodes.length; i++) {
    const id = nodes[i];
    const dx = jittering ? random(-jitter, jitter) : 0;
    const dy = jittering ? random(-jitter, jitter) : 0;
    targets[2 * i] = layers.x.get(id) + dx;
    targets[2 * i + 1] = layers.y.get(id) + dy;
  }

  return {
    nodes,
    indexById,
    targets,
    layers,
    marginFraction,
    margin: {x: 0, y: 0, side: 0},
  };
}

// Margins are a fraction of ONE LAYER GAP rather than an absolute distance.
//
// That matters because preprocessSpec passes the transitive closure, so a 7-point letter
// like B carries a constraint for every pair in a depth-6 chain. An absolute margin big
// enough to look right on a 2-layer letter would be impossible on a 6-layer one; tying it
// to the layer gap makes it adapt to the letter instead of needing per-letter tuning.
function updateMargins(X, ctx) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < ctx.nodes.length; i++) {
    const x = X[2 * i];
    const y = X[2 * i + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const spreadX = maxX - minX;
  const spreadY = maxY - minY;
  const depthX = Math.max(1, ctx.layers.depth.x);
  const depthY = Math.max(1, ctx.layers.depth.y);
  const f = ctx.marginFraction;

  // marginFraction 0 means "no margin at all", used to test strict satisfaction of the
  // bare inequalities -- the only apples-to-apples comparison against a placer that was
  // never asked to keep points a minimum distance apart. Otherwise keep a floor so the
  // hinges still separate coincident points.
  const floor = f === 0 ? 0 : MIN_MARGIN;

  ctx.margin.x = Math.max(floor, (f * spreadX) / depthX);
  ctx.margin.y = Math.max(floor, (f * spreadY) / depthY);
  ctx.margin.side = Math.max(floor, (f * Math.min(spreadX, spreadY)) / Math.max(depthX, depthY));

  return ctx;
}

export {makeContext, updateMargins, DEFAULT_MARGIN_FRACTION};
