export function parseKripkeModel(source) {
  const worlds = new Map(); // id -> { id, atoms: [] }
  const relations = []; // { from, to, agent }
  const constraints = []; // { kind, agents }
  let pointedWorld = null;

  const ensureWorld = (id) => {
    if (!id) return null;
    if (!worlds.has(id)) {
      worlds.set(id, { id, props: [] });
    }
    return worlds.get(id);
  };

  const addAtom = (id, atom) => {
    const w = ensureWorld(id);
    if (w && !w.props.includes(atom)) {
      w.props.push(atom);
    }
  };

  const addEdge = (from, to, agent = "default") => {
    ensureWorld(from);
    ensureWorld(to);
    if (!relations.some((e) => e.from === from && e.to === to && e.agent === agent)) {
      relations.push({ from, to, agent });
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
      const [, from, agent = "default", targets] = relMatch;
      for (const to of targets.split(",").map((s) => s.trim()).filter(Boolean)) {
        addEdge(from, to, agent);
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
    ...relations.map((e) => e.agent),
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

function closeAgentRelations(relations, worldIds, agent, kind) {
  const needsRefl = ["T", "B", "S4", "S5"].includes(kind);
  const needsSym = ["B", "S5"].includes(kind);
  const needsTrans = ["K4", "S4", "S5"].includes(kind);
  const needsSerial = kind === "D";

  const hasEdge = (from, to) =>
    relations.some((e) => e.from === from && e.to === to && e.agent === agent);

  if (needsRefl) {
    for (const w of worldIds) {
      if (!hasEdge(w, w)) relations.push({ from: w, to: w, agent });
    }
  }

  if (needsSerial) {
    for (const w of worldIds) {
      const hasOutgoing = relations.some((e) => e.from === w && e.agent === agent);
      if (!hasOutgoing) relations.push({ from: w, to: w, agent });
    }
  }

  let added = true;
  while (added) {
    added = false;
    const agentEdges = relations.filter((e) => e.agent === agent);

    if (needsSym) {
      for (const { from, to } of agentEdges) {
        if (!hasEdge(to, from)) {
          relations.push({ from: to, to: from, agent });
          added = true;
        }
      }
    }

    if (needsTrans) {
      const currentEdges = relations.filter((e) => e.agent === agent);
      for (const { from: u, to: v } of currentEdges) {
        for (const { from: v2, to: t } of currentEdges) {
          if (v === v2 && !hasEdge(u, t)) {
            relations.push({ from: u, to: t, agent });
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