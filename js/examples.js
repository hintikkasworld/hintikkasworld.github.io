import { parseKripkeModel } from "./kripkemodel_parser.js";

/**
 * @type {import("./kripkemodel").KripkeModel}
 */
export let kripkemodel = {
    pointedWorld: "w0",
    worlds: [
        { id: "w0", p: true, q: false },
        { id: "w1", p: true, q: true },
        { id: "w2", p: false, q: true }
    ],
    edges: [
        { from: "w0", to: "w1", label: "a" },
        { from: "w0", to: "w2", label: "b" },
        { from: "w1", to: "w1", label: "c" }
    ]
};


export function setKripkeModel(newmodel) {
    kripkemodel = newmodel;
}


export const examples = {
    "marble in basket":
        parseKripkeModel(`S5([a,b])
  w0 -a-> w1
  w1 : marble_in_basket,
  -> w1
  `),

    "two muddy children": parseKripkeModel(`
S5([a,b])
w00 -a-> w10
w01 -a-> w11
w10 -b-> w11
w00 -b-> w01
w10 : mud_a
w11 : mud_a, mud_b
w01 : mud_b
-> w11
`),

    "three muddy children": parseKripkeModel(`
S5([a,b,c])
w000 -a-> w100
w001 -a-> w101
w010 -a-> w110
w011 -a-> w111
w000 -b-> w010
w001 -b-> w011
w100 -b-> w110
w101 -b-> w111
w000 -c-> w001
w010 -c-> w011
w100 -c-> w101
w110 -c-> w111
w100 : mud_a
w010 : mud_b
w001 : mud_c
w110 : mud_a, mud_b
w101 : mud_a, mud_c
w011 : mud_b, mud_c
w111 : mud_a, mud_b, mud_c
-> w111
`),


    "two hats": parseKripkeModel(`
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
`),

    "three wise men": parseKripkeModel(`
S5([a,b,c])
w000 -a-> w100
w001 -a-> w101
w010 -a-> w110
w011 -a-> w111
w000 -b-> w010
w001 -b-> w011
w100 -b-> w110
w101 -b-> w111
w000 -c-> w001
w010 -c-> w011
w100 -c-> w101
w110 -c-> w111
w000 : white_hat_a, white_hat_b, white_hat_c
w001 : white_hat_a, white_hat_b, red_hat_c
w010 : white_hat_a, red_hat_b, white_hat_c
w011 : white_hat_a, red_hat_b, red_hat_c
w100 : red_hat_a, white_hat_b, white_hat_c
w101 : red_hat_a, white_hat_b, red_hat_c
w110 : red_hat_a, red_hat_b, white_hat_c
w111 : red_hat_a, red_hat_b, red_hat_c
-> w111
`),



    "minesweeper": createMineSweeperSKM()

};


/**
 * 
 * @returns {import("./symbolic_kripkemodel.js").SymbolicKripkeModel}
 */

function createMineSweeperSKM() {
    const variables = [1, 2, 3, 4].flatMap(i => [1, 2, 3, 4].map(j => `mine_${i}${j}`));
    const variablesPrime = variables.map(v => v + "_");

    return {
        pointedWorld: { mine_11: true, mine_22: true },
        variables,
        edges: {
            'a': `
            ${[...variables, ...variablesPrime].map(v => `var bool: ${v};\n`).join('')}

            constraint ${variablesPrime.join("+")} == 2;
            `}
    }
}

const ALIASES = {
    muddychildren: "two muddy children",
    "muddy children": "two muddy children",
    twohats: "two hats",
};

export function load(name) {
    const key = ALIASES[name] ?? name;
    const spec = examples[key];

    if (!spec) {
        throw new Error("unkown example");
    }

    kripkemodel = spec;
    return kripkemodel;
}


