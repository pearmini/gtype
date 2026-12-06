// Score an arbitrary set of points against a spec's rules.
//
// This deliberately takes a points map rather than solver internals, so it grades the
// greedy placer and the solver on the same yardstick. That makes it both the A/B metric
// and the answer to "which rule does this ugly letter actually violate".

import {compile, getRules} from "../../rules/registry.js";
import {makeContext, updateMargins} from "./context.js";
import "../../rules/index.js";

// Residuals are in normalized glyph units (the glyph spans 1.0), so 1e-6 is numerically
// zero here -- far below anything that could be seen -- while still catching real breaks.
const TOLERANCE = 1e-6;

function evaluateResiduals(spec, pointById, {tolerance = TOLERANCE, marginFraction} = {}) {
  const nodes = [...pointById.keys()];
  const ctx = makeContext(spec, nodes, {marginFraction});

  const X = new Float64Array(2 * nodes.length);
  for (let i = 0; i < nodes.length; i++) {
    const [x, y] = pointById.get(nodes[i]);
    X[2 * i] = x;
    X[2 * i + 1] = y;
  }

  const terms = compile(spec, ctx);
  updateMargins(X, ctx);

  const violations = [];
  const byRule = {};
  let energy = 0;
  let hardEnergy = 0;
  let maxResidual = 0;

  for (const rule of getRules()) {
    byRule[rule.key] = {count: 0, violated: 0, maxResidual: 0};
  }

  for (const term of terms) {
    const residual = Math.abs(term.rule.residual(X, term, ctx));
    const weighted = term.weight * residual * residual;
    energy += weighted;
    if (term.hard) hardEnergy += weighted;
    if (residual > maxResidual) maxResidual = residual;

    const bucket = (byRule[term.ruleKey] ??= {count: 0, violated: 0, maxResidual: 0});
    bucket.count++;
    if (residual > bucket.maxResidual) bucket.maxResidual = residual;

    if (residual > tolerance) {
      bucket.violated++;
      violations.push({
        ruleKey: term.ruleKey,
        source: term.source,
        ids: term.ids,
        residual,
        description: term.rule.describe?.(term) ?? term.source,
      });
    }
  }

  violations.sort((a, b) => b.residual - a.residual);

  return {
    energy,
    hardEnergy,
    maxResidual,
    satisfied: violations.length === 0,
    violations,
    byRule,
    termCount: terms.length,
  };
}

function formatReport(name, report, limit = 3) {
  if (report.satisfied) return `${name}: all ${report.termCount} constraints satisfied.`;
  const worst = report.violations
    .slice(0, limit)
    .map((v) => `${v.description} (residual ${v.residual.toExponential(2)})`)
    .join("; ");
  return `${name}: ${report.violations.length}/${report.termCount} constraints violated. Worst: ${worst}`;
}

export {evaluateResiduals, formatReport};
