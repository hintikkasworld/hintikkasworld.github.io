import { Model } from 'https://cdn.jsdelivr.net/npm/minizinc/dist/minizinc.mjs';



async function solveMiniZinc(mzProgram) {
  const model = new Model();
  model.addFile('csp.mzn', mzProgram);
  const seed = Math.floor(Math.random() * 1e9);
  const progress = model.solve({
    options: {
      solver: 'gecode',
      'random-seed': seed,
      'time-limit': 3000,
    }
  });
  let solution = undefined;
  progress.on('solution', (sol) => {
    solution = sol;
  });
  await progress;
  if (solution)
    return solution.output.json;
  else return undefined;
}


export async function solveCSP(constraints) {
  const miniZincProgram = constraints + `
  
  solve satisfy`;
  const solution = await solveMiniZinc(miniZincProgram);
  return solution;
}

/**
console.log(await solveCSP(`
  var bool: p;
  var bool: q;
  constraint p;
  constraint q;
`));

console.log(await solveCSP(`
  var bool: p;
  var bool: q;
  constraint p;
  constraint not p;
`));

*/
