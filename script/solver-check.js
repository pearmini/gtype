// Headless regression gate for glyph placement.
//
//   node script/solver-check.js
//
// Scores every placer against every letter with the same yardstick and fails if the
// solver satisfies fewer constraints than the greedy placer it replaces. The library is
// dependency-free and DOM-free, so this needs no build step.
//
// The baseline matters: the greedy placer already satisfied 100% of constraints on all
// six letters, so "the solver looks better" is an eyeball judgement but "the solver did
// not regress correctness" is a number, and this is where that number comes from.

// d3 only for randomLcg: the script must draw the SAME sequence the app does, and
// reimplementing it risks diverging on int32 wrapping. The library stays d3-free.
import {randomLcg} from "d3";
import {glyphs, preprocessSpec, alphabet} from "../src/index.js";
import {evaluateResiduals} from "../src/placers/solver/diagnostics.js";
import {fromLinefont} from "../src/convert/fromLinefont.js";
import {linefont} from "../src/convert/linefont.js";

const METHODS = ["greedy", "solver", "solver-warm"];
const SEEDS = [0, 1, 2, 3, 4];
const VARIANTS = 20;

function measure(spec, method) {
  const processed = preprocessSpec(spec);
  let strict = 0;
  let spaced = 0;
  let variants = 0;
  let maxResidual = 0;
  let nonConverged = 0;
  let unplaced = 0;

  for (const seed of SEEDS) {
    const lcg = randomLcg(seed);
    const random = (min, max) => min + (max - min) * lcg();
    const results = glyphs(spec, VARIANTS, {placer: method, random, options: {warn: false}});

    for (const result of results) {
      variants++;
      if (result.points.size < spec.nodes.length) unplaced++;
      if (result.report && result.report.feasible === false) nonConverged++;

      // Correctness: the bare inequalities, no margin. This is the gate, and the only
      // fair comparison against a placer that never had a notion of minimum separation.
      const bare = evaluateResiduals(processed, result.points, {marginFraction: 0});
      if (bare.satisfied) strict++;
      if (bare.maxResidual > maxResidual) maxResidual = bare.maxResidual;

      // Quality: the same constraints with the solver's separation margin. Informational
      // only -- a low score here means points crowd together, not that the glyph is wrong.
      if (evaluateResiduals(processed, result.points).satisfied) spaced++;
    }
  }

  return {
    strictFraction: strict / variants,
    spacedFraction: spaced / variants,
    variants,
    maxResidual,
    nonConverged,
    unplaced,
  };
}

function pct(value) {
  return `${(value * 100).toFixed(1)}%`;
}

function checkConverter() {
  const failures = [];
  let checked = 0;

  for (const source of linefont) {
    if (!source.paths.length) continue;
    const spec = fromLinefont(source);
    const processed = preprocessSpec(spec);
    const count = [...(processed.constraints.position ?? [])].length;
    checked++;
    // The old converter emitted a flat `constraints` array that preprocessSpec read as
    // zero constraints, leaving every point free. Guard against that coming back.
    if (count === 0 && spec.nodes.length > 1) failures.push(source.name);
  }

  return {checked, failures};
}

function main() {
  let failed = false;

  console.log("Placement check\n");
  console.log("  correct = bare inequalities satisfied (the gate)");
  console.log("  spaced  = also satisfied with the solver's separation margin (quality, informational)\n");
  console.log("letter  method          correct   spaced  maxResidual  nonConv  unplaced");

  for (const spec of alphabet) {
    const results = {};
    for (const method of METHODS) {
      results[method] = measure(spec, method);
      const r = results[method];
      console.log(
        `${spec.name.padEnd(7)} ${method.padEnd(13)} ${pct(r.strictFraction).padStart(8)} ${pct(r.spacedFraction).padStart(8)}  ` +
          `${r.maxResidual.toExponential(1).padStart(11)}  ${String(r.nonConverged).padStart(7)}  ${String(r.unplaced).padStart(8)}`
      );
    }

    const baseline = results.greedy.strictFraction;
    for (const method of ["solver", "solver-warm"]) {
      if (results[method].strictFraction < baseline) {
        console.log(
          `  REGRESSION: ${spec.name} ${method} satisfied ${pct(results[method].strictFraction)} ` +
            `vs greedy baseline ${pct(baseline)}`
        );
        failed = true;
      }
    }
    console.log("");
  }

  const converter = checkConverter();
  console.log(`Converter: ${converter.checked} line-font glyphs -> specs with non-zero constraints`);
  if (converter.failures.length > 0) {
    console.log(`  REGRESSION: produced zero constraints for ${converter.failures.join(", ")}`);
    failed = true;
  }

  console.log(failed ? "\nFAIL" : "\nPASS");
  return failed ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.exit(main());
}
