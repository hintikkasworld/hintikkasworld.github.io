import { parseKripkeModel } from "./kripkemodel_parser.js";

/**
 * @typedef { {id: string, props: string[], x: ?number, y: ?number, status: ?string} } World
 * @typedef { {from: string, to: string, agent: string} } Edge
 * @typedef { {pointedWorld: string, worlds: World[], relations: Edge[]} } KripkeModel
 */


/**
 * @type {KripkeModel}
 */
export let kripkemodel = {
  pointedWorld: "w0",
  worlds: [
    { id: 'w0', props: ['p'], x: 250, y: 100, status: null },
    { id: 'w1', props: ['p', 'q'], x: 480, y: 80, status: null },
    { id: 'w2', props: ['q'], x: 480, y: 180, status: null }
  ],
  relations: [
    { from: 'w0', to: 'w1', agent: "a" },
    { from: 'w0', to: 'w2', agent: "b" },
    { from: 'w1', to: 'w1', agent: "c" }
  ]
};




export function setKripkeModel(newmodel) {
  kripkemodel = newmodel;
}


export function load(name) {
  switch (name) {
    case "muddychildren":
      kripkemodel = parseKripkeModel(`
S5([a,b])
w00 -a-> w10
w01 -a-> w11
w10 -b-> w11
w00 -b-> w01
w10 : mud_a
w11 : mud_a, mud_b
w01 : mud_b
-> w11
`);
      break;
  }
}


