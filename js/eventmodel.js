import { parseFormula } from "./formula_parser.js";
import { evaluateAST } from "./model_checker.js";

/**
 * @typedef { {id: string, pre: string, post: {atom: string, value: string}[]} } PossibleEvent
 * @typedef { {from: string, to: string, label: string} } Edge
 * @typedef { {pointedEvent: string, events: PossibleEvent[], relations: Edge[]} } EventModel
 */



/**
 * 
 * @param {import("./kripkemodel.js").KripkeModel} M 
 * @param {import("./eventmodel.js").EventModel} E 
 * @param {*} options 
 * @returns {import("./kripkemodel.js").KripkeModel}
 */
export function productUpdate(M, E, options = {}) {
  const {
    evaluateFormula = evaluateAST,
    idSeparator = "_",
  } = options;


  const pairId = (wId, eId) => `${wId}${idSeparator}${eId}`;

  const productWorlds = [];
  const validPairs = new Set(); // "wId\0eId"

  // 1. Filtrage par précondition + calcul des postconditions sur chaque monde
  for (const w of M.worlds) {
    for (const ev of E.events) {
      const preExpr = ev.pre ?? "true";
      if (!evaluateFormula(parseFormula(preExpr), w.id, M)) {
        continue;
      }

      const productWorld = {...w};

      productWorld.id = pairId(w.id, ev.id);
      for (const { atom, value } of ev.post ?? []) {
        productWorld[atom] = evaluateFormula(parseFormula(value), w.id, M);
      }
      productWorlds.push(productWorld);
      validPairs.add(`${w.id}\0${ev.id}`);
    }
  }

  // 2. Produit des relations d'accessibilité par agent
  const kripkeEdges = M.relations ?? [];
  const eventEdges = E.relations ?? [];
  const productRelations = [];
  const seenEdges = new Set();

  for (const e1 of kripkeEdges) {
    for (const e2 of eventEdges) {
      if (e1.label !== e2.label) continue;

      const fromPairKey = `${e1.from}\0${e2.from}`;
      const toPairKey = `${e1.to}\0${e2.to}`;

      if (!validPairs.has(fromPairKey) || !validPairs.has(toPairKey))
        continue;

      const from = pairId(e1.from, e2.from);
      const to = pairId(e1.to, e2.to);
      const edgeKey = `${e1.label}\0${from}\0${to}`;

      if (!seenEdges.has(edgeKey)) {
        seenEdges.add(edgeKey);
        productRelations.push({
          from,
          to,
          label: e1.label,
        });
      }
    }
  }

  let pointedWorld = null;
  if (M.pointedWorld && E.pointedEvent) {
    const candidateKey = `${M.pointedWorld}\0${E.pointedEvent}`;
    if (validPairs.has(candidateKey)) {
      pointedWorld = pairId(M.pointedWorld, E.pointedEvent);
    }
  }

  return {
    pointedWorld,
    worlds: productWorlds,
    relations: productRelations,
  };
}