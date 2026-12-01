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
        this.kripkemodel = kripkemodel
    };

    getPointedWorld() {
        return this.kripkemodel.worlds.filter((w) => (w.id == this.kripkemodel.pointedWorld))[0];
    };

    /**
     * 
     * @param {import("./kripkemodel").World} world 
     * @param {string} agent 
     * @returns {*}
     */
    getSuccessors(world, agent) {
        const ids = this.kripkemodel.relations.filter((e) => (world.id == e.from) && (e.label == agent)).map((e) => e.to);

        /**
         * {import("./kripkemodel").World[]}
         */
        const successors = ids.map(id => this.kripkemodel.worlds.filter(w => (id == w.id))[0]);
        return new ComicsSuccessorsExplicit(successors);
    };
}




export class ComicsSuccessors {

    *[Symbol.iterator]() { };
}



export class ComicsSuccessorsExplicit {
    constructor(listSuccessors) {
        this.listSuccessors = listSuccessors;
    }

    *[Symbol.iterator]() {
        yield* this.listSuccessors;
    }

}