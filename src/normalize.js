// Fit a set of points into a unit box with a SINGLE scale factor for both axes.
//
// Using one factor is the whole point: scaling x and y independently (which both
// renderers used to do, via separate d3.scaleLinear calls on extent(X) and extent(Y))
// stretches every glyph to fill its viewport and throws away its proportions. Here the
// larger dimension becomes 1 and the smaller keeps its true ratio, reported as
// `width`/`height` so a renderer can centre the glyph without re-deriving anything.

const EPSILON = 1e-9;

function normalizePoints(pointById) {
  const entries = [...pointById.entries()];

  if (entries.length === 0) {
    return {points: new Map(), width: 0, height: 0};
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const [, [x, y]] of entries) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const span = Math.max(spanX, spanY);

  // All points coincide (or a single point): nothing to scale, collapse to the origin.
  const scale = span < EPSILON ? 1 : 1 / span;

  const points = new Map();
  for (const [id, [x, y]] of entries) {
    points.set(id, [(x - minX) * scale, (y - minY) * scale]);
  }

  return {points, width: spanX * scale, height: spanY * scale};
}

export {normalizePoints};
