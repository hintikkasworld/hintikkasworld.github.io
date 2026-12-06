/**
 * @typedef {Object} Subscription
 * @property {function(): void} unsubscribe
 */
import sheet from './ui_comics.css' with { type: 'css' };
import { ComicsEnvironment, ComicsEnvironmentKripkeModel, ComicsSuccessors } from "./ComicsEnvironment.js";
import { ComicsWorld } from "./ui_comics_world.js";

/**
 * @typedef {Object} OpenWorldEntry
 * @property {*} world
 * @property {string} agent
 */

/**
 * @typedef {Object} Point2D
 * @property {number} x
 * @property {number} y
 */

/**
 * Web Component représentant la vue BD des mondes épistémiques.
 * L'élément hôte (`this`) sert de conteneur principal.
 * @extends HTMLElement
 */
export class ComicsView extends HTMLElement {
    /**
     * Crée une instance de `ComicsView`.
     */
    constructor() {
        super();

        this.attachShadow({ mode: 'open' });
        this.shadowRoot.adoptedStyleSheets = [sheet];


        /** @type {HTMLElement} */
        this.scene = document.createElement('div');
        this.scene.id = 'scene';
        this.shadowRoot.appendChild(this.scene);

        const phylactere = document.createElement('p');
        phylactere.id = 'phylactere';
        phylactere.className = 'triangle-isosceles';
        phylactere.hidden = true;
        phylactere.textContent = 'message';

        this.addEventListener('click', (e) => {
            if (e.target !== this) return;
            console.log("click outside");
            this.openWorlds = [];
            this.compute(0);
        });

        /** @type {ComicsWorld} */
        setTimeout(() => {
            const pointedWorld = this.env.getPointedWorld();
            this.canvasRealWorld = this.createComicsWorld(pointedWorld);
            this.canvasRealWorld.id = 'canvasRealWorld';
            this.scene.appendChild(this.canvasRealWorld);
            this.canvasRealWorld.setOnClickAgent((agent) => { this.modifyOpenWorldsClick(0, this.canvasRealWorld, pointedWorld, agent) });
            this.compute(0);
        }, 300);


        this.scene.appendChild(phylactere);

        /** @type {OpenWorldEntry[]} */
        this.openWorlds = [];

        /** @type {Map<*, ComicsWorld>[]} */
        this.canvasFromWorld = [];

        /** @type {number} */
        this.canvasWorldStandardWidth = 320;

        /** @type {number} */
        this.zoomWorldCanvasInBubble = 1.5;

        /** @type {number} */
        this.levelheight = 200;

        /** @type {*} */
        this._obsEnv = undefined;

        /** @type {*} */
        this._readyObservable = undefined;

        /** @type {ComicsEnvironment} */
        this._env = undefined;

        /**
         * 
         * @param {import('./kripkemodel.js').World} world 
         * @returns {ComicsWorld} 
         */
        this.createComicsWorld = (world) => {
            const comicsWorld = /** @type {ComicsWorld} */ (document.createElement("comics-world"));

            const posAgents = {
                "a": { x: 0, y: 40 },
                "b": { x: 100, y: 40 },
                "c": { x: 200, y: 40 },
                "d": { x: 300, y: 40 },
            }

            for (const a of this.env.agents)
                comicsWorld.addImage(`./img/agent${a}.png`, posAgents[a].x, posAgents[a].y, 120);

            if (this.env.variables.includes("marble_in_basket"))
                comicsWorld.addImage(world["marble_in_basket"] ? "./img/basket_with_marble.svg" : "./img/basket.svg", 250, 64, 64);


            for (const color of ["red", "white"])
                for (const a of this.env.agents)
                    if (world[`${color}_hat_${a}`])
                        comicsWorld.addImage(`./img/${color}hat.png`, posAgents[a].x + 30, posAgents[a].y - 10, 50, 32);

            for (const a of this.env.agents)
                if (world[`mud_${a}`])
                    comicsWorld.addImage("./img/mud.png", posAgents[a].x + 35, posAgents[a].y - 10, 50, 32);



            return comicsWorld;
        };
    }

    /**
     * Appelé lorsque l'élément est inséré dans le DOM.
     */
    connectedCallback() {
    }

    /**
     * Appelé lorsque l'élément est retiré du DOM.
     */
    disconnectedCallback() {
    }



    set env(e) {
        this._env = e;
    }


    /**
     * Retourne l'environnement courant.
     * @returns {*}
     */
    get env() {
        return this._env;
    }



    /**
     * Calcule le décalage cumulé d'un élément jusqu'à la scène.
     * @private
     * @param {HTMLElement | null} element
     * @returns {Point2D}
     */
    cumulativeOffset(element) {
        const r = element.getBoundingClientRect();
        const rbig = this.getBoundingClientRect();
        return { x: r.left - rbig.left, y: r.top - rbig.top };
    }

    /**
     * Retourne la largeur maximale autorisée pour un niveau de bulles.
     * @private
     * @returns {number}
     */
    getMaxLevelWidth() {
        return 550;
    }

    /**
     * Calcule la coordonnée Y d'une bulle selon son niveau.
     * @private
     * @param {number} level
     * @returns {number}
     */
    getYLevelBulle(level) {
        return (this.openWorlds.length - level) * this.levelheight;
    }

    /**
     * Dessine les cercles reliant une bulle de pensée à l'agent ou au niveau inférieur.
     * @private
     * @param {number} x1
     * @param {number} y1
     * @param {number} x2
     * @param {number} y2
     */
    drawThinkingCircles(x1, y1, x2, y2) {
        /**
         * @param {number} x
         * @param {number} y
         * @param {number} r
         */
        const circle = (x, y, r) => {
            const circleElement = document.createElement('div');
            circleElement.className = 'bullethought';
            circleElement.style.left = (x - r) + 'px';
            circleElement.style.width = 2 * r + 'px';
            circleElement.style.height = 2 * r + 'px';
            circleElement.style.top = (y - r) + 'px';
            this.scene.appendChild(circleElement);
        };
        const pas = 24;
        const imax = (y1 - y2) / pas;
        let y = y1;
        let r = 3;
        for (let i = 0; i <= imax; i++) {
            const x = x1 + (i * (x2 - x1)) / imax;

            if (y - r < y2)
                return;
            circle(x, y, r);
            y -= pas;
            r *= 1.4;
        }
    }


    /**
     * Retourne la position d'un monde donné à un niveau donné.
     * @private
     * @param {number} level
     * @param {*} world
     * @returns {Point2D}
     */
    getWorldPosition(level, world) {
        return this.cumulativeOffset(this.canvasFromWorld[level].get(world));
    }


    /**
     * Génère un gestionnaire de clic pour ouvrir ou fermer les états mentaux d'un agent.
     * @private
     * @param {number} level
     * @param {ComicsWorld} canvasWorld
     * @param {*} world
     * @returns {boolean}
     */
    modifyOpenWorldsClick(level, canvasWorld, world, agent) {
        this.openWorlds = this.openWorlds.slice(0, level);
        this.openWorlds.push({ world, agent });
        this.compute(level);
        return true;
    }


    /**
     * Supprime tous les niveaux de bulles strictement supérieurs à `level`.
     * @private
     * @param {number} level
     */
    closeLevelsGreaterThan(level) {
        level++;
        while (this.scene.querySelector('#level' + level)) {
            this.scene.querySelector('#level' + level).remove();
            level++;
        }
    }

    /**
     * Crée ou remplace le conteneur DOM correspondant à un niveau de bulle.
     * @private
     * @param {number} level
     * @param {ComicsSuccessors} successorSet
     */
    addLevelDiv(level, successorSet) {
        const existing = this.scene.querySelector('#level' + level);
        if (existing) existing.remove();

        const levelDiv = document.createElement('div');
        levelDiv.id = 'level' + level;
        levelDiv.className = 'bulle';

        const count = document.createElement('div');
        count.id = 'count' + level;
        count.className = 'count';
        levelDiv.appendChild(count);

        const levelDivContent = document.createElement('div');
        levelDivContent.id = 'level-content' + level;
        levelDivContent.className = 'worldcontainer';
        levelDiv.appendChild(levelDivContent);
        levelDiv.onclick = (e) => e.stopPropagation();
        this.scene.appendChild(levelDiv);
    }

    /**
     * Remplit un niveau donné avec les mondes successeurs et gère le défilement infini.
     * @private
     * @param {number} level
     * @param {ComicsSuccessors} successorSet
     */
    levelFillWithWorlds(level, successorSet) {
        const levelContainer = /** @type {HTMLDivElement} */ (this.scene.querySelector('#level-content' + level));

        this.canvasFromWorld[level] = new Map();
        levelContainer.innerHTML = '';

        /** const length = successorSet.length();
         if (length == 0) {
             this.element.querySelector('#level' + level)?.classList.add('error');
         } else {
             this.element.querySelector('#level' + level)?.classList.remove('error');
         } */

        /**
         * @param {*} u
         */
        const showSuccessor = (u) => {
            if (levelContainer.children.length != 0) {
                const or = document.createElement('div');
                or.className = 'orBetweenWorlds';
                or.textContent = 'or';
                levelContainer.appendChild(or);
            }

            const canvasWorld = this.createComicsWorld(u);
            this.canvasFromWorld[level].set(u, canvasWorld);
            levelContainer.appendChild(canvasWorld);

            canvasWorld.setOnClickAgent((agent) => this.modifyOpenWorldsClick(level, canvasWorld, u, agent));
        };

        for (const u of successorSet)
            showSuccessor(u);
    }

    /**
     * Positionne et dimensionne la bulle d'un niveau donné.
     * @private
     * @param {number} x1
     * @param {number} level
     * @param {number} expectedLevelWidth
     */
    levelAdjustPosition(x1, level, expectedLevelWidth) {
        let levelWidth = expectedLevelWidth;

        if (levelWidth > this.getMaxLevelWidth()) {
            levelWidth = this.getMaxLevelWidth();
        }

        let levelLeft = x1 - levelWidth / 2;

        if (levelLeft < 0) {
            levelLeft = 0;
        }

        const w = this.scene.clientWidth;
        if (levelLeft > w - levelWidth) {
            levelLeft = w - levelWidth;
        }

        const levelDiv = /** @type {HTMLDivElement | null} */ (this.scene.querySelector('#level' + level));
        if (levelDiv) {
            levelDiv.style.left = levelLeft + 'px';
            levelDiv.style.width = levelWidth + 'px';
            levelDiv.style.top = this.getYLevelBulle(level) + 'px';
        }
    }

    /**
     * Recalcule la disposition des mondes et des bulles à partir d'un niveau donné.
     * @private
     * @param {number} fromlevel
     */
    compute(fromlevel) {
        const shiftY = (this.openWorlds.length) * this.levelheight;

        this.canvasRealWorld.style.top = shiftY + "px";
        this.canvasRealWorld.style.left = (this.scene.clientWidth / 2 - this.canvasRealWorld.clientWidth / 2) + 'px';
        this.scene.querySelectorAll('.bullethought').forEach((t) => t.remove());

        if (fromlevel == 0) {
            this.canvasFromWorld[0] = new Map();
            this.canvasFromWorld[0].set(this.env.getPointedWorld(), this.canvasRealWorld);

        }

        this.closeLevelsGreaterThan(fromlevel);

        let level = 0;
        for (const worldagent of this.openWorlds) {
            level++;

            const u = worldagent.world;
            const comicsWorldU = this.canvasFromWorld[level - 1].get(u);

            const LEVEL_BULLE_HEIGHT = 150;
            const y = this.getYLevelBulle(level) + LEVEL_BULLE_HEIGHT;
            let x1 = this.getWorldPosition(level - 1, u).x;
            let y1 = this.getWorldPosition(level - 1, u).y;

            const ZOOM_WORLDS_IN_BUBBLES = 0.7;
            const factor = (level <= 1) ? 1.0 : ZOOM_WORLDS_IN_BUBBLES;
            const agentRect = comicsWorldU.getAgentRectangle(worldagent.agent);
            x1 += factor * (agentRect.x1 + agentRect.w / 2);
            y1 += 1 * (agentRect.y1);
            this.drawThinkingCircles(x1, y1, x1, y);

            if (level > fromlevel) {
                const successors = this.env.getSuccessors(worldagent.world, worldagent.agent);
                this.addLevelDiv(level, successors);
                this.levelFillWithWorlds(level, successors);
            }
            this.levelAdjustPosition(x1, level, 20 * this.getCanvasWorldInBubbleWidth() + 64);
        }
        this.scene.style.height = (shiftY + this.canvasRealWorld.clientHeight) + "px";
    }

    /**
     * Retourne la largeur d'un canvas monde à l'intérieur d'une bulle.
     * @private
     * @returns {number}
     */
    getCanvasWorldInBubbleWidth() {
        return this.canvasWorldStandardWidth * this.zoomWorldCanvasInBubble;
    }

}

if (!customElements.get('comics-view')) {
    customElements.define('comics-view', ComicsView);
}
