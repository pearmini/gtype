// Gradient descent with Armijo backtracking. Knows nothing about glyphs: it minimizes
// sum(w * residual^2) over whatever terms it is handed.

import {gradientOf} from "../../rules/registry.js";

const DEFAULTS = {
  maxIterations: 400,
  initialStep: 0.1,
  growth: 1.6,
  shrink: 0.5,
  minStep: 1e-12,
  gradientTolerance: 1e-8,
  hardTolerance: 1e-9,
  stallIterations: 5,
  stallTolerance: 1e-12,
};

// Energy only. Used by the line search, which needs no gradient.
function energy(X, terms, ctx) {
  let total = 0;
  for (const term of terms) {
    const r = term.rule.residual(X, term, ctx);
    if (r === 0) continue;
    total += term.weight * r * r;
  }
  return total;
}

function energyAndGradient(X, terms, ctx, g) {
  g.fill(0);
  let total = 0;
  let hard = 0;

  for (const term of terms) {
    const r = term.rule.residual(X, term, ctx);
    // A slack hinge contributes neither energy nor gradient, which is exactly why
    // ordering can be hard without fighting the soft terms.
    if (r === 0) continue;

    const weighted = term.weight * r * r;
    total += weighted;
    if (term.hard) hard += weighted;

    const dr = gradientOf(X, term, ctx);
    const k = 2 * term.weight * r;
    for (let j = 0; j < term.idx.length; j++) {
      const p = term.idx[j];
      g[2 * p] += k * dr[2 * j];
      g[2 * p + 1] += k * dr[2 * j + 1];
    }
  }

  return {total, hard};
}

function minimize({x0, terms, ctx, onIteration, options = {}}) {
  const o = {...DEFAULTS, ...options};
  const x = Float64Array.from(x0);
  const g = new Float64Array(x.length);
  const trial = new Float64Array(x.length);

  let step = o.initialStep;
  let iterations = 0;
  let stalled = 0;
  let reason = "maxIter";
  let current = {total: Infinity, hard: Infinity};

  for (; iterations < o.maxIterations; iterations++) {
    // Margins are scale-relative, so they are refreshed from the current configuration
    // once per iteration and held constant through the gradient below.
    onIteration?.(x, ctx);

    current = energyAndGradient(x, terms, ctx, g);

    let gradientNorm = 0;
    let gradientMax = 0;
    for (let i = 0; i < g.length; i++) {
      gradientNorm += g[i] * g[i];
      const magnitude = Math.abs(g[i]);
      if (magnitude > gradientMax) gradientMax = magnitude;
    }

    if (current.hard < o.hardTolerance && gradientMax < o.gradientTolerance) {
      reason = "satisfied";
      break;
    }
    if (gradientMax < o.gradientTolerance) {
      reason = "converged";
      break;
    }

    // Armijo backtracking: shrink until the step buys a fair share of the predicted drop.
    let accepted = false;
    let next = current.total;
    while (step > o.minStep) {
      for (let i = 0; i < x.length; i++) trial[i] = x[i] - step * g[i];
      next = energy(trial, terms, ctx);
      if (next <= current.total - 0.5 * step * gradientNorm) {
        accepted = true;
        break;
      }
      step *= o.shrink;
    }

    if (!accepted) {
      reason = "stalled";
      break;
    }

    x.set(trial);

    if (Math.abs(current.total - next) < o.stallTolerance) {
      if (++stalled >= o.stallIterations) {
        reason = "stalled";
        break;
      }
    } else {
      stalled = 0;
    }

    step *= o.growth;
  }

  onIteration?.(x, ctx);
  const final = energyAndGradient(x, terms, ctx, g);

  return {
    x,
    energy: final.total,
    hardEnergy: final.hard,
    iterations,
    reason,
    converged: reason === "satisfied" || reason === "converged",
    feasible: final.hard < o.hardTolerance,
  };
}

export {minimize, energy, energyAndGradient, DEFAULTS};
