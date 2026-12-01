

/**
 * 
 * @param {*} ast 
 * @param {string} worldId 
 * @param {import("./kripkemodel").KripkeModel} model 
 * @returns {boolean}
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
      return world[ast.name] == true;
    case 'NOT':
      return !evaluateAST(ast.expr, worldId, model);
    case 'AND':
      return evaluateAST(ast.left, worldId, model) && evaluateAST(ast.right, worldId, model);
    case 'OR':
      return evaluateAST(ast.left, worldId, model) || evaluateAST(ast.right, worldId, model);
    case 'IMP':
      return !evaluateAST(ast.left, worldId, model) || evaluateAST(ast.right, worldId, model);
    case 'BOX': {
      const accessible = model.relations.filter(edge => (edge.from === worldId) && edge.label == ast.agent).map(e => e.to);
      return accessible.every(targetId => evaluateAST(ast.expr, targetId, model));
    }
    case 'DIA': {
      const accessible = model.relations.filter(edge => (edge.from === worldId) && edge.label == ast.agent).map(r => r.to);
      return accessible.some(targetId => evaluateAST(ast.expr, targetId, model));
    }
  }
}

