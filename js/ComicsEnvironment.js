import { solveCSP } from "./csp_solver.js";

export class ComicsEnvironment {
    getPointedWorld() { };
    getSuccessors(world, label) { };
}

export class ComicsEnvironmentKripkeModel extends ComicsEnvironment {
    /**
     * @param {import("./kripkemodel").KripkeModel} kripkemodel
     */
    constructor(kripkemodel) {
        super();
        this.kripkemodel = kripkemodel;
        this._agents = [...new Set(this.kripkemodel.edges.map((e) => e.label))];
        this._variables = [...new Set(this.kripkemodel.worlds.flatMap((w) => Object.keys(w)))]
    };

    getPointedWorld() {
        return this.kripkemodel.worlds.filter((w) => (w.id == this.kripkemodel.pointedWorld))[0];
    };


    get agents() {
        return this._agents;
    }


    get variables() {
        return this._variables;
    }
    /**
     * 
     * @param {import("./kripkemodel").World} world 
     * @param {string} agent 
     * @returns {*}
     */
    getSuccessors(world, agent) {
        const ids = this.kripkemodel.edges.filter((e) => (world.id == e.from) && (e.label == agent)).map((e) => e.to);

        /**
         * {import("./kripkemodel").World[]}
         */
        const successors = ids.map(id => this.kripkemodel.worlds.filter(w => (id == w.id))[0]);
        return new ComicsSuccessorsExplicit(successors);
    };
}










export class ComicsSuccessors {

    async *[Symbol.asyncIterator]() { };
}



export class ComicsSuccessorsExplicit {
    constructor(listSuccessors) {
        this.listSuccessors = listSuccessors;
    }

    async *[Symbol.asyncIterator]() {
        yield* this.listSuccessors;
    }

}
























export class ComicsEnvironmentSymbolicKripkeModel extends ComicsEnvironment {
    /**
     * @param {import("./symbolic_kripkemodel").SymbolicKripkeModel} kripkemodel
     */
    constructor(kripkemodel) {
        super();
        this.kripkemodel = kripkemodel;
    };

    getPointedWorld() {
        return this.kripkemodel.pointedWorld;
    };


    get agents() {
        return Object.keys(this.kripkemodel.edges);
    }


    get variables() {
        return this.kripkemodel.variables;
    }
    /**
     * 
     * @param {import("./kripkemodel").World} world 
     * @param {string} agent 
     * @returns {*}
     */
    getSuccessors(world, agent) {
        const constraints = this.kripkemodel.edges[agent] + `
constraint ${Object.keys(world).map(v =>
            `${world[v] ? v : `not( ${v})`}`).join(" /\\ ")};\n`;
        return new ComicsSuccessorsSymbolic(constraints);
    };
}


export class ComicsSuccessorsSymbolic {
    constructor(constraints) {
        this.constraints = constraints;
    }

    async *[Symbol.asyncIterator]() {
        while (true) {
            const solution = await solveCSP(this.constraints);

            if (solution == undefined)
                return;

            this.constraints += `
constraint ${Object.keys(solution).map(v =>
                `${solution[v] ? `not( ${v})` : v}`).join(" \\/ ")};\n`;

            console.log(this.constraints)
            const successor = {};
            for (const k in solution) if (k.endsWith("_"))
                successor[k.slice(0, -1)] = solution[k];

            yield successor;
        }

    }

}

