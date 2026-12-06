// Constraint parsing and reachability.
//
// Two operations are built on one graph walk:
//   inferConstraints   - transitive CLOSURE, used to preprocess a spec for solving
//   simplifyConstraints - transitive REDUCTION, used to emit a spec a person can read
// They are inverses, and both need the same reachability information.

function parseConstraint(c) {
  const [s, v, t] = c;
  return [s, v, t];
}

function Node(id) {
  this.id = id;
  this.children = [];
}

// Depth-first walk, calling fn on the start node and everything reachable from it.
//
// `path` holds the nodes on the CURRENT branch, not every node seen, so multiple
// derivation paths to the same node are still each reported -- that multiplicity is what
// redundancy detection counts. It only stops a branch from re-entering a node already on
// it, which is what a contradictory spec (a>b together with b>a) would otherwise do
// forever. For an acyclic graph no node can repeat on a path, so this changes nothing.
function traverse(node, fn, path = new Set()) {
  if (path.has(node.id)) return;
  fn(node);
  path.add(node.id);
  for (const child of node.children) traverse(child, fn, path);
  path.delete(node.id);
}

// Split by operator using the parsed operator position rather than a substring test, so
// a node id that happens to be "v" cannot be mistaken for the vertical operator.
function byOperator(constraints, operator) {
  return [...constraints].filter((c) => parseConstraint(c)[1] === operator);
}

// Everything reachable within one axis, plus how many distinct paths re-derive each of
// the constraints that was given explicitly.
function reachability(constraints, operator) {
  const nodeById = new Map();
  const original = new Set(constraints);
  const derived = new Set(constraints);
  const countBySource = new Map();

  for (const c of original) {
    const [s, , t] = parseConstraint(c);
    if (!nodeById.has(s)) nodeById.set(s, new Node(s));
    if (!nodeById.has(t)) nodeById.set(t, new Node(t));
    nodeById.get(s).children.push(nodeById.get(t));
  }

  for (const node of nodeById.values()) {
    const sourceId = node.id;
    traverse(node, (child) => {
      const targetId = child.id;
      if (targetId === sourceId) return;
      const c = `${sourceId}${operator}${targetId}`;
      derived.add(c);
      if (original.has(c)) countBySource.set(c, (countBySource.get(c) ?? 0) + 1);
    });
  }

  return {derived, original, countBySource};
}

// A constraint is redundant when more than one path derives it: it is already implied by
// the others and can be dropped without changing the feasible region.
function redundantConstraints(constraints) {
  const redundant = new Set();
  for (const operator of [">", "v"]) {
    const {countBySource} = reachability(byOperator(constraints, operator), operator);
    for (const [c, count] of countBySource) {
      if (count > 1) redundant.add(c);
    }
  }
  return redundant;
}

// Transitive closure, warning about constraints that were already implied.
function inferConstraints(constraints) {
  // byOperator only recognizes ">" and "v", so anything else would vanish here. A typo
  // should be visible rather than silently reducing the glyph's constraints.
  for (const c of constraints) {
    const operator = parseConstraint(c)[1];
    if (operator !== ">" && operator !== "v") {
      console.warn(`Ignoring constraint "${c}": "${operator}" is not a known operator (expected ">" or "v").`);
    }
  }

  const expand = (operator) => {
    const {derived, countBySource} = reachability(byOperator(constraints, operator), operator);
    for (const [c, count] of countBySource) {
      if (count > 1) console.warn(`${c} is redundant.`);
    }
    return derived;
  };
  return [...expand(">"), ...expand("v")];
}

// Transitive reduction: the smallest set with the same closure.
function simplifyConstraints(constraints) {
  const redundant = redundantConstraints(constraints);
  return [...constraints].filter((c) => !redundant.has(c));
}

export {
  parseConstraint,
  Node,
  traverse,
  reachability,
  inferConstraints,
  simplifyConstraints,
  redundantConstraints,
};
