// Constraint parsing, transitive closure and transitive reduction.
//
// Two operations are built on one graph:
//   inferConstraints    - CLOSURE, used to preprocess a spec for solving
//   simplifyConstraints - REDUCTION, used to emit a spec a person can read
// They are inverses.
//
// Both are polynomial. An earlier version enumerated every simple path between every
// pair of nodes, which is exponential in the number of points: on an all-pairs input
// (which is exactly what the line-font converter produces) it cost 7ms at 16 points,
// 113ms at 20, and 446ms at 22 -- roughly 4x per two points, so a 26-point glyph would
// hang. Closure needs only first-discovery order, and redundancy needs only a
// reachability test, so neither requires path enumeration.

function parseConstraint(c) {
  const [s, v, t] = c;
  return [s, v, t];
}

const OPERATORS = [">", "v"];

// Split by operator using the parsed operator position rather than a substring test, so
// a node id that happens to be "v" cannot be mistaken for the vertical operator.
function byOperator(constraints, operator) {
  return [...constraints].filter((c) => parseConstraint(c)[1] === operator);
}

// Adjacency for one axis.
//
// `order` lists nodes as they are first seen -- source then target, constraint by
// constraint -- because the closure is emitted in that order and callers downstream are
// sensitive to it (the greedy placer walks its constraint map in insertion order, so a
// different order means different variants for the same seed).
function buildGraph(constraints) {
  const successors = new Map();
  const order = [];

  const ensure = (id) => {
    if (successors.has(id)) return;
    successors.set(id, []);
    order.push(id);
  };

  // A Set, so a constraint repeated in the input does not create a parallel edge --
  // which the redundancy test below relies on.
  for (const c of new Set(constraints)) {
    const [s, , t] = parseConstraint(c);
    ensure(s);
    ensure(t);
    successors.get(s).push(t);
  }

  return {successors, order};
}

// Nodes reachable from `start`, in depth-first pre-order, each listed once.
//
// `start` itself comes first. The visited set both keeps this linear and makes a
// contradictory spec (a>b together with b>a) terminate instead of recursing forever.
function reachableFrom(start, successors) {
  const visited = new Set();
  const discovered = [];
  const stack = [start];

  // Iterative so that a long chain cannot overflow the stack.
  while (stack.length > 0) {
    const id = stack.pop();
    if (visited.has(id)) continue;
    visited.add(id);
    discovered.push(id);

    const next = successors.get(id) ?? [];
    // Reversed, so the first successor is popped first and the walk matches recursive
    // depth-first pre-order.
    for (let i = next.length - 1; i >= 0; i--) {
      if (!visited.has(next[i])) stack.push(next[i]);
    }
  }

  return discovered;
}

// Is `t` reachable from `s` WITHOUT the direct edge s->t?
//
// That is the standard test for an edge being implied by the others, and it replaces
// counting paths: an edge is implied exactly when some other route already forces it.
function impliedWithoutDirectEdge(s, t, successors) {
  const visited = new Set([s]);
  const stack = [];

  for (const next of successors.get(s) ?? []) {
    // Skip the direct edge itself. There are no parallel edges, so this skips exactly one.
    if (next === t) continue;
    stack.push(next);
  }

  while (stack.length > 0) {
    const id = stack.pop();
    if (id === t) return true;
    if (visited.has(id)) continue;
    visited.add(id);
    for (const next of successors.get(id) ?? []) stack.push(next);
  }

  return false;
}

// Transitive closure of one axis, as a Set: the originals in their given order, then
// every derived pair in discovery order.
function closeAxis(constraints, operator) {
  const {successors, order} = buildGraph(constraints);
  const derived = new Set(constraints);

  for (const start of order) {
    for (const id of reachableFrom(start, successors)) {
      if (id === start) continue;
      derived.add(`${start}${operator}${id}`);
    }
  }

  return derived;
}

// The constraints that are already implied by the others, and so can be dropped without
// changing the feasible region.
function redundantConstraints(constraints) {
  const redundant = new Set();

  for (const operator of OPERATORS) {
    const axis = byOperator(constraints, operator);
    const {successors} = buildGraph(axis);
    for (const c of axis) {
      const [s, , t] = parseConstraint(c);
      if (impliedWithoutDirectEdge(s, t, successors)) redundant.add(c);
    }
  }

  return redundant;
}

function warnUnknownOperators(constraints) {
  for (const c of constraints) {
    const operator = parseConstraint(c)[1];
    if (!OPERATORS.includes(operator)) {
      console.warn(`Ignoring constraint "${c}": "${operator}" is not a known operator (expected ">" or "v").`);
    }
  }
}

// Transitive closure, warning about constraints that were already implied.
function inferConstraints(constraints) {
  // byOperator recognizes only ">" and "v", so anything else would vanish here. A typo
  // should be visible rather than silently reducing the glyph's constraints.
  warnUnknownOperators(constraints);

  for (const c of redundantConstraints(constraints)) {
    console.warn(`${c} is redundant.`);
  }

  return [...closeAxis(byOperator(constraints, ">"), ">"), ...closeAxis(byOperator(constraints, "v"), "v")];
}

// Transitive reduction: the smallest set with the same closure.
function simplifyConstraints(constraints) {
  const redundant = redundantConstraints(constraints);
  return [...constraints].filter((c) => !redundant.has(c));
}

export {parseConstraint, inferConstraints, simplifyConstraints, redundantConstraints};
