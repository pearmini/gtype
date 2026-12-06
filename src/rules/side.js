// Side constraints, as a signed-distance hinge.
//
// "p>q,r" means point p lies on the left of the directed line q -> r, matching toLeft()
// in src/geometry.js: satisfied when cross(r - q, p - q) < 0.
//
// The raw cross product scales with segment length, so it is divided by |q->r| to give a
// true signed distance. That puts the penalty in the same units as the ordering margin,
// so one margin setting governs both and there is no separate knob to tune.
//
// This replaces the bbox-clipping, polygon-sorting, rejection-sampling block in the
// greedy placer -- and unlike that code it never gives up: an infeasible constraint
// degrades to a positive residual that shows up in diagnostics.

import {registerRule} from "./registry.js";

const EPSILON = 1e-9;

function parseSide(source) {
  const parts = String(source).split(">");
  if (parts.length !== 2) return null;
  const point = parts[0].trim();
  const ends = parts[1].split(",").map((s) => s.trim());
  if (ends.length !== 2) return null;
  const [start, end] = ends;
  if (!point || !start || !end) return null;
  return [point, start, end];
}

registerRule({
  key: "side",
  hard: true,
  weight: 100,

  refs(source) {
    return parseSide(source) ?? [];
  },

  parse(source) {
    const ids = parseSide(source);
    return ids ? {ids} : null;
  },

  residual(X, term, ctx) {
    const [p, q, r] = term.idx;
    const px = X[2 * p];
    const py = X[2 * p + 1];
    const qx = X[2 * q];
    const qy = X[2 * q + 1];
    const rx = X[2 * r];
    const ry = X[2 * r + 1];

    const ux = rx - qx;
    const uy = ry - qy;
    const length = Math.hypot(ux, uy) + EPSILON;
    const distance = (ux * (py - qy) - uy * (px - qx)) / length;

    const slack = ctx.margin.side + distance;
    return slack > 0 ? slack : 0;
  },

  // Gradient of the signed distance with the denominator held constant within the
  // iteration. Standard, stable, and exact in the limit that matters: as the residual
  // goes to zero the frozen term's error goes with it.
  gradient(X, term) {
    const out = term.scratch;
    const [p, q, r] = term.idx;
    const px = X[2 * p];
    const py = X[2 * p + 1];
    const qx = X[2 * q];
    const qy = X[2 * q + 1];
    const rx = X[2 * r];
    const ry = X[2 * r + 1];

    const length = Math.hypot(rx - qx, ry - qy) + EPSILON;
    const k = 1 / length;

    out[0] = (qy - ry) * k; // d/dpx
    out[1] = (rx - qx) * k; // d/dpy
    out[2] = (ry - py) * k; // d/dqx
    out[3] = (px - rx) * k; // d/dqy
    out[4] = (py - qy) * k; // d/drx
    out[5] = (qx - px) * k; // d/dry
    return out;
  },

  describe(term) {
    const [p, q, r] = term.ids;
    return `${p} left of line ${q}->${r}`;
  },
});
