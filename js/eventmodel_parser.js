
/**
 * 
 * @param {string} source 
 * @returns {import("./eventmodel").EventModel}
 */

export function parseEventModel(source) {
  const events = new Map(); // id -> { id, pre: string, post: [{ atom, value: string }] }
  const relations = []; // { from, to, agent }
  const constraints = []; // { kind, agents }
  let pointedEvent = null;

  const ensureEvent = (id) => {
    if (!id) return null;
    if (!events.has(id)) {
      events.set(id, { id, pre: "true", post: [] });
    }
    return events.get(id);
  };

  const addEdge = (from, to, label = "default") => {
    ensureEvent(from);
    ensureEvent(to);
    if (!relations.some((e) => e.from === from && e.to === to && e.label === label)) {
      relations.push({ from, to, label });
    }
  };

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.split("#")[0].trim();
    if (!line) continue;

    // 1. Contrainte de frame : S5([a, b]) ou S5(*)
    const frameMatch = line.match(/^(K|T|D|B|K4|S4|S5)\(\s*(\*|\[[^\]]*\])\s*\)$/);
    if (frameMatch) {
      const [, kind, rawAgents] = frameMatch;
      const agents =
        rawAgents === "*"
          ? "*"
          : rawAgents
              .slice(1, -1)
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
      constraints.push({ kind, agents });
      continue;
    }

    // 2. Événement pointé : -> e0
    const pointedMatch = line.match(/^->\s*([A-Za-z_]\w*)$/);
    if (pointedMatch) {
      pointedEvent = pointedMatch[1];
      ensureEvent(pointedEvent);
      continue;
    }

    // 3. Relation d'accessibilité : e0 -a-> e1, e2 ou e0 -> e1
    const relMatch = line.match(/^([A-Za-z_]\w*)\s*(?:-([A-Za-z_]\w*))?->\s*(.+)$/);
    if (relMatch) {
      const [, from, label = "default", targets] = relMatch;
      for (const to of targets.split(",").map((s) => s.trim()).filter(Boolean)) {
        addEdge(from, to, label);
      }
      continue;
    }

    // 4. Précondition : e0 ? !p && q
    const preMatch = line.match(/^([A-Za-z_]\w*)\s*\?\s*(.+)$/);
    if (preMatch) {
      const [, id, expr] = preMatch;
      ensureEvent(id).pre = expr.trim();
      continue;
    }

    // 5. Postconditions : e0 ! +p, -q  ou  e0 ! p=p || q, r=!r
    const postMatch = line.match(/^([A-Za-z_]\w*)\s*!\s*(.+)$/);
    if (postMatch) {
      const [, id, postRaw] = postMatch;
      const ev = ensureEvent(id);

      for (const clause of postRaw.split(",").map((s) => s.trim()).filter(Boolean)) {
        const prefixMatch = clause.match(/^([+-])\s*([A-Za-z_]\w*)$/);
        if (prefixMatch) {
          ev.post.push({
            atom: prefixMatch[2],
            value: prefixMatch[1] === "+" ? "true" : "false",
          });
          continue;
        }

        const assignMatch = clause.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
        if (assignMatch) {
          const formula = assignMatch[2].trim();
          if (!formula) {
            throw new Error(`Empty formula in postcondition "${clause}" in line: "${line}"`);
          }
          ev.post.push({ atom: assignMatch[1], value: formula });
          continue;
        }

        throw new Error(`Invalid postcondition "${clause}" in line: "${line}"`);
      }
      continue;
    }

    throw new Error(`Invalid event model line: "${line}"`);
  }

  // Clôture des relations par agent
  const knownAgents = new Set([
    "a",
    "b",
    "c",
    ...relations.map((e) => e.label),
  ]);

  for (const { kind, agents } of constraints) {
    const targetAgents = agents === "*" ? [...knownAgents] : agents;
    for (const label of targetAgents) {
      closeAgentRelations(relations, [...events.keys()], label, kind);
    }
  }

  return {
    pointedEvent,
    events: [...events.values()],
    edges: relations,
  };
}

function closeAgentRelations(relations, eventIds, label, kind) {
  const needsRefl = ["T", "B", "S4", "S5"].includes(kind);
  const needsSym = ["B", "S5"].includes(kind);
  const needsTrans = ["K4", "S4", "S5"].includes(kind);
  const needsSerial = kind === "D";

  const hasEdge = (from, to) =>
    relations.some((e) => e.from === from && e.to === to && e.label === label);

  if (needsRefl) {
    for (const e of eventIds) {
      if (!hasEdge(e, e)) relations.push({ from: e, to: e, label });
    }
  }

  if (needsSerial) {
    for (const e of eventIds) {
      const hasOutgoing = relations.some((rel) => rel.from === e && rel.label === label);
      if (!hasOutgoing) relations.push({ from: e, to: e, label });
    }
  }

  let added = true;
  while (added) {
    added = false;
    const agentEdges = relations.filter((e) => e.label === label);

    if (needsSym) {
      for (const { from, to } of agentEdges) {
        if (!hasEdge(to, from)) {
          relations.push({ from: to, to: from, label });
          added = true;
        }
      }
    }

    if (needsTrans) {
      const currentEdges = relations.filter((e) => e.label === label);
      for (const { from: u, to: v } of currentEdges) {
        for (const { from: v2, to: t } of currentEdges) {
          if (v === v2 && !hasEdge(u, t)) {
            relations.push({ from: u, to: t, label });
            added = true;
          }
        }
      }
    }
  }
}