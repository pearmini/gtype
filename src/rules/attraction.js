// Soft pull toward each point's canonical target.
//
// This is not a spec rule -- it carries no constraint key, because its targets come from
// the layering, jittered per variant, not from the spec. It is what turns "any feasible
// point" into "a well-proportioned feasible point".
//
// The targets are jittered PER VARIANT and this term pulls toward the jittered value, not
// the canonical one. Pulling toward a single unjittered canonical form would drag all
// twenty variants onto the same glyph; pulling toward a jittered one gives each variant
// its own well-proportioned ideal and lands it on the nearest valid point to that.

const attraction = {
  key: "attraction",
  hard: false,
  weight: 1,

  residual(X, term) {
    return X[2 * term.idx[0] + term.data] - term.target;
  },

  gradient(X, term) {
    const out = term.scratch;
    out[0] = 0;
    out[1] = 0;
    out[term.data] = 1;
    return out;
  },

  describe(term) {
    return `${term.ids[0]} near its ${term.data === 0 ? "x" : "y"} target`;
  },
};

// One term per point per axis, so a point pulled off its target is named individually in
// diagnostics rather than hidden inside a combined distance.
function attractionTerms(ctx, weight = attraction.weight) {
  const terms = [];
  for (let i = 0; i < ctx.nodes.length; i++) {
    for (let axis = 0; axis < 2; axis++) {
      terms.push({
        rule: attraction,
        ruleKey: attraction.key,
        source: `${ctx.nodes[i]}:${axis === 0 ? "x" : "y"}`,
        ids: [ctx.nodes[i]],
        idx: Int32Array.of(i),
        data: axis,
        target: ctx.targets[2 * i + axis],
        hard: false,
        weight,
        scratch: new Float64Array(2),
      });
    }
  }
  return terms;
}

export {attraction, attractionTerms};
