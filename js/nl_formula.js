import { atomsToNaturalLanguage } from "./nl_atoms.js";

/**
 * 1. RÈGLES D'OPÉRATEURS BINAIRES (du plus prioritaire au moins prioritaire)
 *    - keywords : mots-clés reconnus dans la phrase
 *    - rightAssoc : true pour -> (associatif à droite), false sinon
 *    - build(left, right) : formatage de la formule résultante
 */
const BINARY_RULES = [
  {
    name: "AND",
    keywords: ["and"],
    rightAssoc: false,
    build: (left, right) => `(${left} and ${right})`,
  },
  {
    name: "OR",
    keywords: ["or"],
    rightAssoc: false,
    build: (left, right) => `(${left} or ${right})`,
  },
  {
    name: "IMPLIES",
    keywords: ["implies", "->", "=>"],
    rightAssoc: true,
    build: (left, right) => `(${left} -> ${right})`,
  },
  {
    name: "IFF",
    keywords: ["iff", "if and only if", "<->", "<=>"],
    rightAssoc: false,
    build: (left, right) => `(${left} <-> ${right})`,
  },
];

/**
 * 2. RÈGLES D'OPÉRATEURS UNAIRES / MODAUX (évaluées de haut en bas — les plus spécifiques d'abord)
 *    - pattern : regex matchant le début d'une expression.
 *                Si la regex contient un groupe final `(.*)` (optionnel), il correspond au reste de la phrase.
 *    - build(match, innerFormula) : construit la formule à partir des groupes capturés et de la sous-formule.
 */
const UNARY_RULES = [
  // Négation directe en notation formule : "~K_a ..."
  {
    pattern: /^~k_([a-z0-9_]+)(?:\s+(.*))?$/,
    build: ([, agent], phi) => `~K_${agent} ${phi}`,
  },
  // Connaissance directe en notation formule : "K_a ..."
  {
    pattern: /^k_([a-z0-9_]+)(?:\s+(.*))?$/,
    build: ([, agent], phi) => `K_${agent} ${phi}`,
  },

  // Negated "knows whether"
  {
    pattern: /^(?:agent\s+)?([a-z0-9_]+)\s+(?:does\s+not|doesn't)\s+know\s+whether(?:\s+(.*))?$/,
    build: ([, agent], phi) => `not(K_${agent} ${phi} or K_${agent} not ${phi})`,
  },
  // Positive "knows whether"
  {
    pattern: /^(?:agent\s+)?([a-z0-9_]+)\s+knows\s+whether(?:\s+(.*))?$/,
    build: ([, agent], phi) => `(K_${agent} ${phi} or K_${agent} not ${phi})`,
  },
  // Negated "knows"
  {
    pattern: /^(?:agent\s+)?([a-z0-9_]+)\s+(?:does\s+not|doesn't)\s+know(?:\s+that)?(?:\s+(.*))?$/,
    build: ([, agent], phi) => `not K_${agent} ${phi}`,
  },
  // Positive "knows"
  {
    pattern: /^(?:agent\s+)?([a-z0-9_]+)\s+knows(?:\s+that)?(?:\s+(.*))?$/,
    build: ([, agent], phi) => `K_${agent} ${phi}`,
  },
  // Négation logique standard ("not ...")
  {
    pattern: /^not(?:\s+(.*))?$/,
    build: (_, phi) => `not ${phi}`,
  },
  // Négation logique standard ("not ...")
  {
    pattern: /^~(?:\s+(.*))?$/,
    build: (_, phi) => `not ${phi}`,
  },
];

// ============================================================================
// MOTEUR DE PARSING (n'a généralement plus besoin d'être modifié)
// ============================================================================

function normalizeText(str) {
  return str
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(input, binaryRules) {
  // Construit une regex qui sépare les parenthèses et les opérateurs binaires multi-mots ou simples
  const allBinaryKeywords = binaryRules
    .flatMap((r) => r.keywords)
    .sort((a, b) => b.length - a.length); // plus longs d'abord (ex: "if and only if" avant "if")

  const escapedKeywords = allBinaryKeywords.map((kw) =>
    kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")
  );

  const splitter = new RegExp(`(\\(|\\)|\\b(?:${escapedKeywords.join("|")})\\b)`, "g");
  const parts = input.split(splitter).map((s) => s.trim()).filter(Boolean);

  return parts.map((part) => {
    if (part === "(" || part === ")") return { type: part, value: part };
    const matchedRule = binaryRules.find((r) =>
      r.keywords.some((kw) => new RegExp(`^${kw.replace(/\s+/g, "\\s+")}$`).test(part))
    );
    if (matchedRule) return { type: "BINARY", rule: matchedRule, value: part };
    return { type: "PHRASE", value: part };
  });
}

function matchAtom(phrase, atomMap) {
  let bestAtom = null;
  let bestLen = -1;

  for (const [atomKey, variants] of Object.entries(atomMap)) {
    for (const variant of variants) {
      const v = normalizeText(variant);
      if (phrase === v && v.length > bestLen) {
        bestAtom = atomKey;
        bestLen = v.length;
      }
    }
  }

  if (bestAtom) return bestAtom;
  throw new Error(`Atomic proposition not recognized: "${phrase}"`);
}


/**
 * @param {string} input
 * @param {Record<string, string[]>} [atomMap]
 * @param {{ unaryRules?: Array, binaryRules?: Array }} [options]
 * @return {string}
 */
export function nl2strformula(
  input,
  atomMap = atomsToNaturalLanguage,
  { unaryRules = UNARY_RULES, binaryRules = BINARY_RULES } = {}
) {
  const normalized = normalizeText(input);
  const stream = tokenize(normalized, binaryRules);
  let pos = 0;

  const peek = () => stream[pos];
  const consume = () => stream[pos++];

  // Descente récursive générique sur les niveaux de précédence de BINARY_RULES
  function parseBinary(levelIndex = binaryRules.length - 1) {
    if (levelIndex < 0) {
      return parseUnary();
    }

    const currentRule = binaryRules[levelIndex];
    let left = parseBinary(levelIndex - 1);

    while (peek()?.type === "BINARY" && peek().rule === currentRule) {
      consume();
      const right = currentRule.rightAssoc
        ? parseBinary(levelIndex)
        : parseBinary(levelIndex - 1);
      left = currentRule.build(left, right);
    }

    return left;
  }

  function parseUnary() {
    const tok = peek();
    if (!tok) {
      throw new Error("Weird end of analysis.");
    }

    if (tok.type === "(") {
      consume();
      const inner = parseBinary();
      if (peek()?.type !== ")") {
        throw new Error("Missing ending parenthesis ')'.");
      }
      consume();
      return inner;
    }

    if (tok.type === "PHRASE") {
      consume();

      // Teste chaque règle unaire dans l'ordre
      for (const rule of unaryRules) {
        const match = tok.value.match(rule.pattern);
        if (match) {
          // Le dernier groupe capturé représente l'éventuel reste de la phrase avant '(' ou fin de segment
          const remainder = (match[match.length - 1] || "").trim();
          const innerFormula =
            remainder.length > 0
              ? nl2strformula(remainder, atomMap, { unaryRules, binaryRules })
              : parseUnary();

          return rule.build(match, innerFormula);
        }
      }

      return matchAtom(tok.value, atomMap);
    }

    throw new Error(`Unexpected token: "${tok.value}"`);
  }

  const result = parseBinary();
  if (pos < stream.length) {
    throw new Error(`Too many tokens: "${stream[pos].value}"`);
  }
  return result;
}








/******/
console.log(nl2strformula("agent a is muddy"));
console.log(nl2strformula("mud_a"));