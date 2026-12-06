/**
 * @typedef { {pointedWorld: object, variables: string[], edges: {[agent: string]: string;}} } SymbolicKripkeModel
 */

export {};


/**
 * {

   pointedWorld: <JS dictionary>

   edges: ["a":  miniZinc specification for a-edges between variables and variables ending with "_",
"b":  miniZinc specification for b-edges between variables and variables ending with "_",

}
 */