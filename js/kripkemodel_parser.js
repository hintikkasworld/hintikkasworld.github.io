/**
 * 
 * @param {string} source 
 * @returns {import("./kripkemodel").KripkeModel}
 */
export function parseKripkeModel(source) {
  const worlds = new Map();
  const relations = []; // { from, to, agent }
  const constraints = []; // { kind, agents }
  let pointedWorld = null;

  const ensureWorld = (id) => {
    if (!id) return null;
    if (!worlds.has(id)) {
      worlds.set(id, { id });
    }
    return worlds.get(id);
  };

  const addAtom = (id, atom) => {
    const w = ensureWorld(id);
    w[atom] = true;
  };

  const addEdge = (from, to, label = "default") => {
    ensureWorld(from);
    ensureWorld(to);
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

    // 2. Monde pointé : -> w0
    const pointedMatch = line.match(/^->\s*([A-Za-z_]\w*)$/);
    if (pointedMatch) {
      pointedWorld = pointedMatch[1];
      ensureWorld(pointedWorld);
      continue;
    }

    // 3. Relation d'accessibilité : w0 -a-> w1, w2 ou w0 -> w1
    const relMatch = line.match(/^([A-Za-z_]\w*)\s*(?:-([A-Za-z_]\w*))?->\s*(.+)$/);
    if (relMatch) {
      const [, from, label = "default", targets] = relMatch;
      for (const to of targets.split(",").map((s) => s.trim()).filter(Boolean)) {
        addEdge(from, to, label);
      }
      continue;
    }

    // 4. Valuation : w0 : p, q
    const valMatch = line.match(/^([A-Za-z_]\w*)\s*:\s*(.*)$/);
    if (valMatch) {
      const [, id, atomsStr] = valMatch;
      ensureWorld(id);
      const atoms = atomsStr
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      for (const atom of atoms) addAtom(id, atom);
      continue;
    }

    throw new Error(`Invalid line: "${line}"`);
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
    for (const agent of targetAgents) {
      closeAgentRelations(relations, [...worlds.keys()], agent, kind);
    }
  }

  return {
    pointedWorld,
    worlds: [...worlds.values()],
    relations,
  };
}

function closeAgentRelations(relations, worldIds, label, kind) {
  const needsRefl = ["T", "B", "S4", "S5"].includes(kind);
  const needsSym = ["B", "S5"].includes(kind);
  const needsTrans = ["K4", "S4", "S5"].includes(kind);
  const needsSerial = kind === "D";

  const hasEdge = (from, to) =>
    relations.some((e) => e.from === from && e.to === to && e.label === label);

  if (needsRefl) {
    for (const w of worldIds) {
      if (!hasEdge(w, w)) relations.push({ from: w, to: w, label });
    }
  }

  if (needsSerial) {
    for (const w of worldIds) {
      const hasOutgoing = relations.some((e) => e.from === w && e.label === label);
      if (!hasOutgoing) relations.push({ from: w, to: w, label });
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

/**
const model = parseKripkeModel(`
S5([a, b])
-> w0

w0 : p, q
w1 : p
w2 :

w0 -a-> w1
w1 -a-> w2
w0 -b-> w1
w1 -c-> w2
`);

console.log(model);
 */