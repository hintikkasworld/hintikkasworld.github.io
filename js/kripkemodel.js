import { parseKripkeModel } from "./kripkemodel_parser.js";

/**
 * @typedef {{ id: string } & Record<string, boolean | number | string>} World
 * @typedef { {from: string, to: string, label: string} } Edge
 * @typedef { {pointedWorld: string, worlds: World[], relations: Edge[]} } KripkeModel
 */


/**
 * @type {KripkeModel}
 */
export let kripkemodel = {
  pointedWorld: "w0",
  worlds: [
    { id: "w0", p: true, q: false },
    { id: "w1", p: true, q: true },
    { id: "w2", p: false, q: true }
  ],
  relations: [
    { from: "w0", to: "w1", label: "a" },
    { from: "w0", to: "w2", label: "b" },
    { from: "w1", to: "w1", label: "c" }
  ]
};


export function setKripkeModel(newmodel) {
  kripkemodel = newmodel;
}


export function load(name) {
  switch (name) {
    case "muddychildren":
    case "muddy children":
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


    case "sallyandann":
    case "sally and ann":
      kripkemodel = parseKripkeModel(`
S5([s,a])
w_basket -s-> w_box
w_basket : marble_in_basket
w_box : marble_in_box
-> w_box
`);
      break;

    case "twohats":
    case "two hats":
      kripkemodel = parseKripkeModel(`
S5([a,b])
w_rr -a-> w_wr
w_rw -a-> w_ww
w_rr -b-> w_rw
w_wr -b-> w_ww
w_rr : red_hat_a, red_hat_b
w_rw : red_hat_a, white_hat_b
w_wr : white_hat_a, red_hat_b
w_ww : white_hat_a, white_hat_b
-> w_rr
`);
      break;

    default:
      throw Error("unkown example");
  }

}


