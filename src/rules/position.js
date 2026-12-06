// Ordering constraints, as hinges.
//
// "a>b" means x_a < x_b and "avb" means y_a < y_b -- the operators read backwards from
// what they look like, matching the original placer's behaviour.
//
// The residual is a hinge, so it is exactly zero across the whole feasible interior and
// contributes no gradient there. That is what lets ordering be hard while softer rules
// pick among the configurations that satisfy it.
//
// The margin must be strictly positive: at m = 0 the hinge is satisfied by x_a == x_b and
// the glyph collapses onto a line.

import {registerRule} from "./registry.js";
import {parseConstraint, inferConstraints} from "../spec/constraints.js";

const AXIS = {">": 0, v: 1};

registerRule({
  key: "position",
  hard: true,
  weight: 100,

  refs(source) {
    const [s, , t] = parseConstraint(source);
    return [s, t];
  },

  expand: inferConstraints,

  parse(source) {
    const [s, op, t] = parseConstraint(source);
    const axis = AXIS[op];
    if (axis === undefined || !s || !t || s === t) return null;
    return {ids: [s, t], data: axis};
  },

  residual(X, term, ctx) {
    const axis = term.data;
    const a = 2 * term.idx[0] + axis;
    const b = 2 * term.idx[1] + axis;
    const margin = axis === 0 ? ctx.margin.x : ctx.margin.y;
    const slack = margin + X[a] - X[b];
    return slack > 0 ? slack : 0;
  },

  gradient(X, term) {
    const out = term.scratch;
    out.fill(0);
    const axis = term.data;
    // d/d(a) = +1, d/d(b) = -1 on the constrained axis; zero on the other.
    out[axis] = 1;
    out[2 + axis] = -1;
    return out;
  },

  describe(term) {
    const [s, t] = term.ids;
    return term.data === 0 ? `${s} left of ${t}` : `${s} above ${t}`;
  },
});
