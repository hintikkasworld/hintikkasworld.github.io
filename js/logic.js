

/**
 * 
 * @param {*} ast 
 * @param {string} worldId 
 * @param {import("./kripkemodel").KripkeModel} model 
 * @returns 
 */
export function evaluateAST(ast, worldId, model) {
  const world = model.worlds.find(w => w.id === worldId);
  if (!world) throw new Error(`World '${worldId}' does not exist`);

  switch (ast.type) {
    case 'PROP':
      if (ast.name == "true")
        return true;
      if (ast.name == "false")
        return false;
      return world.props.includes(ast.name);
    case 'NOT':
      return !evaluateAST(ast.expr, worldId, model);
    case 'AND':
      return evaluateAST(ast.left, worldId, model) && evaluateAST(ast.right, worldId, model);
    case 'OR':
      return evaluateAST(ast.left, worldId, model) || evaluateAST(ast.right, worldId, model);
    case 'IMP':
      return !evaluateAST(ast.left, worldId, model) || evaluateAST(ast.right, worldId, model);
    case 'BOX': {
      const accessible = model.relations.filter(edge => (edge.from === worldId) && edge.agent == ast.agent).map(e => e.to);
      return accessible.every(targetId => evaluateAST(ast.expr, targetId, model));
    }
    case 'DIA': {
      const accessible = model.relations.filter(edge => (edge.from === worldId) && edge.agent == ast.agent).map(r => r.to);
      return accessible.some(targetId => evaluateAST(ast.expr, targetId, model));
    }
  }
}

// Vérification des propriétés de la relation d'accessibilité
export function checkFrameProperties(model) {
  const ids = model.worlds.map(w => w.id);
  const hasRel = (a, b) => model.relations.some(r => r.from === a && r.to === b);

  const reflexive = ids.every(w => hasRel(w, w));
  const symmetric = model.relations.every(r => hasRel(r.to, r.from));
  const transitive = model.relations.every(r1 =>
    model.relations.filter(r2 => r2.from === r1.to).every(r2 => hasRel(r1.from, r2.to))
  );
  const euclidean = model.relations.every(r1 =>
    model.relations.filter(r2 => r2.from === r1.from).every(r2 => hasRel(r1.to, r2.to))
  );

  let sys = ['K'];
  if (reflexive) sys.push('T');
  if (reflexive && transitive) sys.push('S4');
  if (reflexive && symmetric && transitive) sys.push('S5');

  return { reflexive, symmetric, transitive, euclidean, systems: sys.join(', ') };
}
