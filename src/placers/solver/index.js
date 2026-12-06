// Solver-backed placement.
//
// Drop-in for pointsByConstraints: same signature, same return type, so both renderers
// and anything else on that seam work unchanged.
//
// How a variant is produced:
//   1. Layer the position constraints to get a canonical, well-proportioned target
//      coordinate for every point (see ./layering.js).
//   2. Jitter those targets using the caller's seeded `random`.
//   3. Descend to the feasible point nearest the jittered targets, with ordering and side
//      constraints as hard hinges and the attraction to targets as the only soft term.
//
// For a letter with no side constraints the energy is convex -- a sum of convex squared
// hinges and a quadratic -- so there is a single minimum and descent is reliable. Side
// constraints are the only source of nonconvexity, which is why restarts exist.

import {compile} from "../../rules/registry.js";
import {makeContext, updateMargins} from "./context.js";
import {minimize} from "./descent.js";
import {attractionTerms} from "../../rules/attraction.js";
import {evaluateResiduals, formatReport} from "./diagnostics.js";
import {pointsByConstraints} from "../greedy.js";
import "../../rules/index.js";

const DEFAULTS = {
  jitter: 0.12,
  marginFraction: 0.35,
  softWeight: 1,
  restarts: 2,
  polishIterations: 60,
  init: "canonical", // "canonical" | "random" | "greedy"
  warn: true,
};

function uniqueNodes(spec) {
  const nodes = [];
  const seen = new Set();
  for (const id of spec.nodes ?? []) {
    if (seen.has(id)) continue;
    seen.add(id);
    nodes.push(id);
  }
  return nodes;
}

function initialGuess(mode, {ctx, spec, random, nodes}) {
  const X = Float64Array.from(ctx.targets);

  if (mode === "random") {
    for (let i = 0; i < X.length; i++) X[i] = random(0, 1);
    return X;
  }

  if (mode === "greedy") {
    // Warm start: let the old placer guess, then repair it. Any node it drops keeps its
    // canonical target, which is also why the solver never returns an unplaced node.
    const guess = pointsByConstraints(spec, {random});
    for (let i = 0; i < nodes.length; i++) {
      const point = guess.get(nodes[i]);
      if (!point) continue;
      X[2 * i] = point[0];
      X[2 * i + 1] = point[1];
    }
    return X;
  }

  return X; // "canonical": start at the jittered targets
}

function pointsBySolver(spec, {random, debug = false, options = {}} = {}) {
  if (typeof random !== "function") {
    throw new TypeError("pointsBySolver() requires a `random(min, max)` function.");
  }

  const o = {...DEFAULTS, ...options};
  const nodes = uniqueNodes(spec);

  if (nodes.length === 0) {
    const empty = new Map();
    empty.report = {satisfied: true, violations: [], termCount: 0};
    return empty;
  }

  const ctx = makeContext(spec, nodes, {
    marginFraction: o.marginFraction,
    random,
    jitter: o.jitter,
  });

  const constraintTerms = compile(spec, ctx);
  const softTerms = attractionTerms(ctx, o.softWeight);
  const hardTerms = constraintTerms.filter((t) => t.hard);
  const allTerms = [...constraintTerms, ...softTerms];

  let best = null;

  for (let attempt = 0; attempt <= o.restarts; attempt++) {
    const x0 = initialGuess(attempt === 0 ? o.init : "random", {ctx, spec, random, nodes});

    const solved = minimize({x0, terms: allTerms, ctx, onIteration: updateMargins});

    // Polish with ordering alone, so a soft term can never be what leaves a glyph
    // infeasible. With only hinges left this is a no-op whenever the glyph is already
    // feasible, which is the common case.
    const polished = minimize({
      x0: solved.x,
      terms: hardTerms,
      ctx,
      onIteration: updateMargins,
      options: {maxIterations: o.polishIterations},
    });

    if (best === null || polished.hardEnergy < best.hardEnergy) best = polished;
    if (best.feasible) break;
  }

  const points = new Map();
  for (let i = 0; i < nodes.length; i++) {
    points.set(nodes[i], [best.x[2 * i], best.x[2 * i + 1]]);
  }

  const report = evaluateResiduals(spec, points, {marginFraction: o.marginFraction});
  report.reason = best.reason;
  report.iterations = best.iterations;
  report.feasible = best.feasible;
  points.report = report;

  if (ctx.layers.cyclic) {
    console.warn(
      `glyph ${spec.name ?? "(unnamed)"}: position constraints contain a cycle; ordering cannot be satisfied.`
    );
  }

  // Never swallow a failure: the greedy placer's silent `continue` on infeasible side
  // constraints is exactly the behaviour this replaces.
  if (o.warn && !report.satisfied) {
    console.warn(`solver: ${formatReport(spec.name ?? "(unnamed)", report)} [stopped: ${best.reason}]`);
  }

  if (debug) {
    console.log(`solver ${spec.name}: ${best.reason} in ${best.iterations} iterations`, {
      energy: best.energy,
      hardEnergy: best.hardEnergy,
      byRule: report.byRule,
    });
  }

  return points;
}

export {pointsBySolver, DEFAULTS};
