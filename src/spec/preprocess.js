// Validate a spec and expand its constraints, driven by the rule registry.
//
// Nothing here knows what "position" or "side" mean. Each rule reports which node ids a
// constraint string refers to (`refs`) and optionally how to expand the list (`expand`,
// e.g. the transitive closure), so adding a rule type needs no edit in this file.

import {getRules} from "../rules/registry.js";
import "../rules/index.js";

function preprocessSpec({nodes = [], links = [], constraints = {}, ...rest}) {
  const known = new Set(nodes);

  const processed = {};
  for (const rule of getRules()) {
    const sources = constraints[rule.key] ?? [];
    const valid = sources.filter((source) => {
      const refs = rule.refs?.(source);
      return Array.isArray(refs) && refs.length > 0 && refs.every((id) => known.has(id));
    });
    processed[rule.key] = rule.expand ? rule.expand(valid) : valid;
  }

  // Keep any constraint key no rule claims, rather than silently dropping it: a typo in a
  // spec should be visible, not vanish.
  for (const [key, value] of Object.entries(constraints)) {
    if (!(key in processed)) processed[key] = value;
  }

  const validLinks = links
    .map((link) =>
      link
        .split(",")
        .filter((id) => known.has(id))
        .join(",")
    )
    .filter((link) => link.length > 0);

  return {...rest, nodes, links: validLinks, constraints: processed};
}

export {preprocessSpec};
