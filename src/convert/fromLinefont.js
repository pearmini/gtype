// Derive a GType spec from an outline-style line font.
//
// This is the bootstrap for filling out the alphabet: take a glyph defined as explicit
// coordinate polylines, deduplicate its points, and read off the ordering constraints
// that those coordinates happen to satisfy. The result is a spec whose feasible region
// contains the original glyph, plus every other letterform with the same orderings.
//
// Three bugs fixed here relative to the original script/convert.js, all of which made its
// output unusable and together explain why it never led to more letters:
//
//   1. It returned `constraints` as a flat array, but preprocessSpec reads
//      `constraints.position`, so every generated spec resolved to ZERO constraints and
//      left all points free.
//   2. Its polarity was inverted. It emitted `ax >= bx ? a>b`, but "a>b" means x_a < x_b,
//      so generated letters came out mirrored on both axes.
//   3. `gtype` was never exported, so the per-character path was reachable only through
//      the CLI.

import {simplifyConstraints} from "../spec/constraints.js";

const FIRST_ID = 97; // "a"
const MAX_NODES = 26;

// Node ids are SINGLE characters because that is what the constraint format allows:
// parseConstraint reads "a>b" positionally as [c[0], c[1], c[2]]. A multi-character id
// would be silently mangled in every constraint mentioning it, so a glyph with more than
// 26 distinct points has to fail loudly instead.
function idFor(index) {
  if (index >= MAX_NODES) {
    throw new Error(
      `A glyph can have at most ${MAX_NODES} distinct points: the constraint format uses ` +
        `single-character node ids. Got point ${index + 1}.`
    );
  }
  return String.fromCharCode(FIRST_ID + index);
}

// Ordering constraints every pair of points satisfies in the source coordinates.
//
// Note the polarity: "a>b" means x_a < x_b, and "avb" means y_a < y_b. So the point with
// the SMALLER coordinate goes on the left of the operator.
function constraintsFor(ids, positionById) {
  const position = [];

  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i];
      const b = ids[j];
      const [ax, ay] = positionById.get(a);
      const [bx, by] = positionById.get(b);

      if (ax !== bx) position.push(ax < bx ? `${a}>${b}` : `${b}>${a}`);
      if (ay !== by) position.push(ay < by ? `${a}v${b}` : `${b}v${a}`);
    }
  }

  return position;
}

// One line-font glyph -> one GType spec.
function fromLinefont({name, paths = []}) {
  const idByKey = new Map();
  const positionById = new Map();
  const nodes = [];

  const keyOf = ([x, y]) => `${x},${y}`;

  for (const path of paths) {
    for (const point of path) {
      const key = keyOf(point);
      if (idByKey.has(key)) continue;
      const id = idFor(idByKey.size);
      idByKey.set(key, id);
      positionById.set(id, point);
      nodes.push(id);
    }
  }

  const links = paths
    .map((path) => path.map((point) => idByKey.get(keyOf(point))).join(","))
    .filter((link) => link.length > 0);

  return {
    name,
    nodes,
    links,
    // Reduced, not closed: the closure is re-derived by preprocessSpec, and a reduced set
    // is what a person would want to read and edit by hand.
    constraints: {position: simplifyConstraints(constraintsFor(nodes, positionById))},
  };
}

function convert(linefont) {
  return linefont.map(fromLinefont);
}

export {fromLinefont, convert};
