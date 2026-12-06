import * as d3 from "d3";

// Draws one pre-computed glyph. All placement and normalization happens in the library;
// this only maps the glyph's unit box into pixels, with a single scale for both axes so
// the glyph keeps the proportions the solver gave it.
function drawSVG(node, {glyph, curveType = d3.curveLinear, showDebug = false} = {}) {
  const width = 200;
  const height = 200;
  const padding = 30;
  const inner = Math.min(width, height) - padding * 2;

  const {points, paths, width: gw, height: gh} = glyph;

  // Centre the glyph's box inside the padded square. normalizePoints guarantees
  // max(gw, gh) === 1, so `inner` is the scale for both axes.
  const originX = padding + (inner - gw * inner) / 2;
  const originY = padding + (inner - gh * inner) / 2;
  const scaleX = (x) => originX + x * inner;
  const scaleY = (y) => originY + y * inner;

  const svg = d3
    .select(node)
    .append("svg")
    .attr("width", width)
    .attr("height", height)
    .attr("viewBox", `0 0 ${width} ${height}`)
    .style("width", "100%")
    .style("height", "100%");

  const line = d3
    .line()
    .curve(curveType)
    .x((d) => scaleX(d[0]))
    .y((d) => scaleY(d[1]));

  svg
    .selectAll("path")
    .data(paths)
    .join("path")
    .attr("d", line)
    .attr("stroke", "#e5e5e5")
    .attr("fill", "none")
    .attr("stroke-width", 1.5);

  if (showDebug) {
    const entries = [...points.entries()];
    // Points named in the solver's report violated a rule; tint them so a bad glyph
    // shows which rule failed without opening devtools.
    const violating = new Set(glyph.report?.violations?.flatMap((v) => v.ids) ?? []);

    svg
      .selectAll("circle")
      .data(entries)
      .join("circle")
      .attr("cx", (d) => scaleX(d[1][0]))
      .attr("cy", (d) => scaleY(d[1][1]))
      .attr("r", 8)
      .attr("fill", (d) => (violating.has(d[0]) ? "#ef4444" : "#e5e5e5"));

    svg
      .selectAll("text")
      .data(entries)
      .join("text")
      .text((d) => d[0])
      .attr("x", (d) => scaleX(d[1][0]))
      .attr("y", (d) => scaleY(d[1][1]))
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "middle")
      .attr("fill", (d) => (violating.has(d[0]) ? "#fff" : "#000"))
      .attr("font-size", 12);
  }
}

export {drawSVG};
