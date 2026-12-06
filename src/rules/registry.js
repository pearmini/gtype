// Rules as data.
//
// The point of this file is that adding a rule later costs one `residual` function and an
// import — no solver edit, no preprocess edit, no renderer edit. A rule definition is:
//
//   {
//     key,                          // the key under spec.constraints
//     hard,                         // true: ordering, never traded away
//     weight,                       // default weight for its terms
//     refs(source),                 // -> [id, ...]   used to validate a spec
//     expand?(sources),             // -> sources     e.g. transitive closure
//     parse(source, ctx),           // -> {ids, data} | null
//     residual(X, term, ctx),       // -> number, 0 when satisfied
//     gradient?(X, term, ctx),      // -> d(residual)/d(coord), [x0,y0,x1,y1,...]
//     describe(term),               // -> human-readable string for diagnostics
//   }
//
// Coordinates live in one flat array: point p is at X[2p], X[2p+1]. A term's `idx` holds
// point indices, and a gradient is returned in the same order as `idx`.

const ruleByKey = new Map();

function registerRule(definition) {
  if (!definition?.key) throw new Error("A rule needs a `key`.");
  if (typeof definition.residual !== "function") {
    throw new Error(`Rule "${definition.key}" needs a residual() function.`);
  }
  ruleByKey.set(definition.key, definition);
}

function getRules() {
  return [...ruleByKey.values()];
}

function getRule(key) {
  return ruleByKey.get(key);
}

const STEP = 1e-6;

// Central differences over only this term's own coordinates. For a 3-point rule that is
// 12 residual evaluations, which at this scale is cheap enough to be the permanent answer
// for any rule that does not supply an analytic gradient.
function numericGradient(X, term, ctx, rule) {
  const out = term.scratch;
  for (let j = 0; j < term.idx.length; j++) {
    const p = term.idx[j];
    for (let axis = 0; axis < 2; axis++) {
      const slot = 2 * p + axis;
      const original = X[slot];
      X[slot] = original + STEP;
      const plus = rule.residual(X, term, ctx);
      X[slot] = original - STEP;
      const minus = rule.residual(X, term, ctx);
      X[slot] = original;
      out[2 * j + axis] = (plus - minus) / (2 * STEP);
    }
  }
  return out;
}

function gradientOf(X, term, ctx) {
  const {rule} = term;
  return rule.gradient ? rule.gradient(X, term, ctx) : numericGradient(X, term, ctx, rule);
}

// Turn a preprocessed spec into a flat list of terms the solver can evaluate.
function compile(spec, ctx, {weights = {}} = {}) {
  const terms = [];
  const constraints = spec.constraints ?? {};

  for (const rule of getRules()) {
    const sources = constraints[rule.key];
    if (!sources) continue;

    for (const source of sources) {
      const parsed = rule.parse(source, ctx);
      if (!parsed) continue;
      const ids = parsed.ids;
      // Validate BEFORE building the typed array: Int32Array coerces undefined to 0, so
      // an unknown id would otherwise silently alias to whichever point is at index 0.
      const resolved = ids.map((id) => ctx.indexById.get(id));
      if (resolved.some((i) => i === undefined)) continue;
      const idx = Int32Array.from(resolved);

      terms.push({
        rule,
        ruleKey: rule.key,
        source,
        ids,
        idx,
        data: parsed.data,
        hard: rule.hard === true,
        weight: weights[rule.key] ?? rule.weight ?? 1,
        scratch: new Float64Array(2 * idx.length),
      });
    }
  }

  return terms;
}

export {registerRule, getRules, getRule, compile, gradientOf, numericGradient};
