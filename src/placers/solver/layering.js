// Canonical layout by longest-path layering.
//
// This is the proportion fix. The greedy placer gave every gap an independent uniform
// draw against a hard-coded unit scale, in no shared coordinate frame, so ordering was
// respected but spacing was arbitrary. Here each axis is layered by topological depth, so
// every point gets a position in ONE frame and the glyph has proportions by construction.
//
// Longest-path depth is invariant under transitive closure: a shortcut edge a->c beside
// a->b->c gives depth 1 while the path gives 2, and the max wins. That matters because
// preprocessSpec hands us the closure, not the reduction.

import {parseConstraint} from "../../spec/constraints.js";

// Depth of every node in one axis's DAG. Returns {depthById, maxDepth}.
function layerAxis(nodes, constraints, operator) {
  const successors = new Map(nodes.map((id) => [id, []]));
  const inDegree = new Map(nodes.map((id) => [id, 0]));
  const seen = new Set();

  for (const constraint of constraints) {
    const [source, op, target] = parseConstraint(constraint);
    if (op !== operator) continue;
    if (!successors.has(source) || !successors.has(target)) continue;
    successors.get(source).push(target);
    inDegree.set(target, inDegree.get(target) + 1);
    seen.add(source);
    seen.add(target);
  }

  const depthById = new Map(nodes.map((id) => [id, 0]));
  const queue = nodes.filter((id) => inDegree.get(id) === 0);
  let settled = 0;

  while (queue.length > 0) {
    const id = queue.shift();
    settled++;
    for (const next of successors.get(id)) {
      const candidate = depthById.get(id) + 1;
      if (candidate > depthById.get(next)) depthById.set(next, candidate);
      inDegree.set(next, inDegree.get(next) - 1);
      if (inDegree.get(next) === 0) queue.push(next);
    }
  }

  // Kahn settles every node only when the graph is acyclic. A contradictory spec
  // (a>b together with b>a) leaves nodes stuck; say so rather than placing them silently.
  const cyclic = settled < nodes.length;

  let maxDepth = 0;
  for (const depth of depthById.values()) if (depth > maxDepth) maxDepth = depth;

  return {depthById, maxDepth, cyclic, constrained: seen};
}

// Canonical target coordinate in [0, 1] for every node on both axes.
//
// A node that no constraint mentions on an axis has no depth to speak of, so it goes to
// the middle of that axis rather than piling up at 0 with the true sources.
function layerTargets(nodes, positionConstraints) {
  const horizontal = layerAxis(nodes, positionConstraints, ">");
  const vertical = layerAxis(nodes, positionConstraints, "v");

  const targetOf = (axis, id) => {
    if (!axis.constrained.has(id)) return 0.5;
    return axis.maxDepth === 0 ? 0.5 : axis.depthById.get(id) / axis.maxDepth;
  };

  const x = new Map(nodes.map((id) => [id, targetOf(horizontal, id)]));
  const y = new Map(nodes.map((id) => [id, targetOf(vertical, id)]));

  return {
    x,
    y,
    depth: {x: horizontal.maxDepth, y: vertical.maxDepth},
    cyclic: horizontal.cyclic || vertical.cyclic,
  };
}

export {layerTargets, layerAxis};
