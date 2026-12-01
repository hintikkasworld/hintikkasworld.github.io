const colors = { 'a': "red", "b": "#3b82f6", "c": "orange" };
const DEFAULT_COLOR = "black";

class KripkeModelElement extends HTMLElement {
    constructor() {
        super();
        this.attachShadow({ mode: 'open' });

        /**  @type {import("./kripkemodel").KripkeModel} */
        this._model = { pointedWorld: "w0", worlds: [], relations: [] };
        this.pos = {};
        this.draggedWorld = null;
        this.animationFrameId = null;

    }

    set model(newModel) {
        this._model = structuredClone(newModel);
        this.draw();
        this.startSimulation();
    }


    initPosition() {
        if (this.canvas)
            this._model.worlds?.forEach((w) => {
                if (this.pos[w.id] == undefined) {
                    this.pos[w.id] = { x: Math.random() * this.canvas.width, y: Math.random() * this.canvas.height, vx: 0, vy: 0 };
                }
            });
    }

    get model() {
        return this._model;
    }

    connectedCallback() {
        this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          width: 100%;
          min-width: 300px;
          min-height: 300px;
          position: relative;
        }
        canvas {
          display: block;
          width: 100%;
          height: 100%;
          cursor: grab;
          background-color: rgba(255, 255, 255, 0.2);
        }
        canvas:active {
          cursor: grabbing;
        }
      </style>
      <canvas></canvas>
    `;

        this.canvas = this.shadowRoot.querySelector('canvas');
        this.ctx = this.canvas.getContext('2d');

        this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
        this.resizeObserver.observe(this);

        this.bindEvents();
        this.resizeCanvas();
        this.startSimulation();
    }

    disconnectedCallback() {
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
        }
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
        }
    }

    resizeCanvas() {
        if (!this.canvas) return;
        this.canvas.width = this.clientWidth;
        this.canvas.height = this.clientHeight;
        this.draw();
    }

    bindEvents() {
        this.canvas.addEventListener('mousedown', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            this.draggedWorld = this._model.worlds.find(
                (w) => {
                    const p = this.pos[w.id];
                    return Math.hypot(p.x - x, p.y - y) <= 32
                }
            );
            this.startSimulation();

        });

        this.canvas.addEventListener('mousemove', (e) => {
            if (!this.draggedWorld) return;
            const rect = this.canvas.getBoundingClientRect();
            const p = this.pos[this.draggedWorld.id];
            p.x = e.clientX - rect.left;
            p.y = e.clientY - rect.top;
            this.draw();
        });

        const stopDrag = () => {
            if (this.draggedWorld) {
                this.draggedWorld = null;
                // Émet un événement personnalisé si l'extérieur veut sauvegarder les nouvelles positions
                this.dispatchEvent(new CustomEvent('model-updated', { detail: this._model }));
            }
        };

        this.canvas.addEventListener('mouseup', stopDrag);
        this.canvas.addEventListener('mouseleave', stopDrag);
    }

    /**
     * 
     * @param {number} fromX 
     * @param {number} fromY 
     * @param {number} toX 
     * @param {number} toY 
     * @param {string} color 
     * @param {number} curveOffset 
     * @param {string} label 
     */
    drawArrow(fromX, fromY, toX, toY, color, curveOffset = 0, label = '') {
        const headlen = 12;
        const radius = 32;
        const strokeColor = color || DEFAULT_COLOR;

        const dx = toX - fromX;
        const dy = toY - fromY;
        const dist = Math.hypot(dx, dy) || 1;

        // Vecteur unitaire directionnel et vecteur normal (perpendiculaire)
        const ux = dx / dist;
        const uy = dy / dist;
        const nx = -uy;
        const ny = ux;

        // Point de contrôle de la courbe quadratique
        const midX = (fromX + toX) / 2;
        const midY = (fromY + toY) / 2;
        const ctrlX = midX + nx * curveOffset;
        const ctrlY = midY + ny * curveOffset;

        // Direction approximative au départ (vers ctrl) et à l'arrivée (depuis ctrl)
        const startAngle = Math.atan2(ctrlY - fromY, ctrlX - fromX);
        const endAngle = Math.atan2(toY - ctrlY, toX - ctrlX);

        const startX = fromX + Math.cos(startAngle) * radius;
        const startY = fromY + Math.sin(startAngle) * radius;
        const endX = toX - Math.cos(endAngle) * (radius + 4);
        const endY = toY - Math.sin(endAngle) * (radius + 4);

        // Tracé de la ligne ou de la courbe
        this.ctx.beginPath();
        this.ctx.moveTo(startX, startY);
        if (Math.abs(curveOffset) < 0.01) {
            this.ctx.lineTo(endX, endY);
        } else {
            this.ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        }
        this.ctx.strokeStyle = strokeColor;
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        // Pointe de la flèche orientée selon la tangente finale
        this.ctx.beginPath();
        this.ctx.moveTo(endX, endY);
        this.ctx.lineTo(
            endX - headlen * Math.cos(endAngle - Math.PI / 6),
            endY - headlen * Math.sin(endAngle - Math.PI / 6)
        );
        this.ctx.lineTo(
            endX - headlen * Math.cos(endAngle + Math.PI / 6),
            endY - headlen * Math.sin(endAngle + Math.PI / 6)
        );
        this.ctx.fillStyle = strokeColor;
        this.ctx.closePath();
        this.ctx.fill();

        // Label de l'agent positionné au sommet réel de la courbe quadratique (t = 0.5)
        if (label) {
            const labelX = 0.25 * startX + 0.5 * ctrlX + 0.25 * endX;
            const labelY = 0.25 * startY + 0.5 * ctrlY + 0.25 * endY;

            this.ctx.font = 'bold 12px monospace';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';

            // Léger fond pour garder le texte lisible par-dessus le trait
            const textWidth = this.ctx.measureText(label).width;
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            this.ctx.fillRect(labelX - textWidth / 2 - 3, labelY - 8, textWidth + 6, 16);

            this.ctx.fillStyle = strokeColor;
            this.ctx.fillText(label, labelX, labelY);
        }
    }


    /**
     * 
     * @param {number} x 
     * @param {number} y 
     * @param {string} color 
     * @param {number} shift 
     * @param {string} label 
     */
    drawSelfLoop(x, y, color, shift, label = '') {
        const strokeColor = color || DEFAULT_COLOR;

        this.ctx.beginPath();
        this.ctx.arc(x, y - 36, 14 + shift * 3, 0.2 * Math.PI, 0.8 * Math.PI, true);
        this.ctx.strokeStyle = strokeColor;
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.arc(x + 14, y - 26, 4, 0, Math.PI * 2);
        this.ctx.fillStyle = strokeColor;
        this.ctx.fill();

        if (label) {
            const labelX = x;
            const labelY = y - 48 - 15 * shift;
            const textWidth = this.ctx.measureText(label).width;
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            this.ctx.fillRect(labelX - textWidth / 2 - 3, labelY - 8, textWidth + 6, 16);

            this.ctx.font = 'bold 12px monospace';
            this.ctx.textAlign = 'center';
            this.ctx.fillStyle = strokeColor;
            this.ctx.fillText(label, x, y - 48 - 15 * shift);
        }
    }

    draw() {
        if (!this.ctx || !this._model) return;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.initPosition();
        this._model.worlds?.forEach((w) => {
            if (w.id === this._model.pointedWorld) {
                const p = this.pos[w.id];
                this.drawArrow(p.x - 64, p.y, p.x, p.y, DEFAULT_COLOR);
            }
        });

        this._model.relations?.forEach((edge) => {
            const w1 = this._model.worlds.find((w) => w.id === edge.from);
            const w2 = this._model.worlds.find((w) => w.id === edge.to);
            if (!w1 || !w2) return;
            const p1 = this.pos[w1.id];
            const p2 = this.pos[w2.id];
            if (w1.id === w2.id) this.drawSelfLoop(p1.x, p1.y, colors[edge.label], (edge.label.charCodeAt(0) - 'a'.charCodeAt(0)), edge.label);
            else this.drawArrow(p1.x, p1.y, p2.x, p2.y, colors[edge.label], 10 + (edge.label.charCodeAt(0) - 'a'.charCodeAt(0)) * 10, edge.label);
        });

        this._model.worlds?.forEach((w) => {
            this.ctx.beginPath();
            const p = this.pos[w.id];
            this.ctx.arc(p.x, p.y, 32, 0, Math.PI * 2);
            this.ctx.fillStyle = '#262626';
            this.ctx.fill();

            this.ctx.lineWidth = 3;
            this.ctx.strokeStyle = '#d6dde9';
            this.ctx.stroke();

            this.ctx.fillStyle = '#fff';
            this.ctx.font = 'bold 14px sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(w.id, p.x, p.y - 4);

            this.ctx.fillStyle = '#a3e635';
            this.ctx.font = '12px monospace';

            const txtVal = Object.entries(w).filter(([key]) => key !== "id")
                .map(([key, val]) => {
                    if (typeof val === "boolean") return val ? key : `¬${key}`;
                    return `${key} = ${val}`;
                })
                .join(", ");
            this.ctx.fillText(txtVal, p.x, p.y + 14);
        });



        //   this.canvas.style.height = Math.max(...Object.values(this.pos).map(p => p.y)) + "px";

    }



















    /**
         * Calcule et applique les forces physiques sur les nœuds
         * @returns {number} L'énergie cinétique totale du système (pour savoir quand stopper l'animation)
         */
    applyForces() {
        const worlds = this._model.worlds || [];
        if (worlds.length === 0) return 0;

        // Paramètres physiques ajustables
        const REPULSION = 8000;      // Force de répulsion entre les nœuds
        const SPRING_LENGTH = 150;   // Longueur idéale des arêtes (en pixels)
        const SPRING_K = 0.04;       // Raideur des ressorts
        const CENTER_GRAVITY = 0.02; // Force d'attraction vers le centre
        const DAMPING = 0.85;        // Friction (0 à 1) pour stabiliser le graphe
        const PADDING = 45;          // Marge par rapport aux bords du canvas
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        // 1. Initialisation des positions et vélocités si absentes
        worlds.forEach((w) => {
            if (!this.pos[w.id]) {
                this.pos[w.id] = {
                    // Apparition près du centre avec un léger décalage aléatoire
                    x: centerX + (Math.random() - 0.5) * 100,
                    y: centerY + (Math.random() - 0.5) * 100,
                    vx: 0,
                    vy: 0
                };
            }
        });

        // 2. Répulsion entre toutes les paires de mondes + Gravité centrale
        for (let i = 0; i < worlds.length; i++) {
            const w1 = worlds[i];
            const p1 = this.pos[w1.id];

            // Gravité vers le centre
            p1.vx += (centerX - p1.x) * CENTER_GRAVITY;
            p1.vy += (centerY - p1.y) * CENTER_GRAVITY;

            for (let j = i + 1; j < worlds.length; j++) {
                const w2 = worlds[j];
                const p2 = this.pos[w2.id];

                let dx = p1.x - p2.x;
                let dy = p1.y - p2.y;
                let dist = Math.hypot(dx, dy);

                // Éviter la division par zéro si deux nœuds sont exactement au même endroit
                if (dist < 1) {
                    dx = (Math.random() - 0.5) * 2;
                    dy = (Math.random() - 0.5) * 2;
                    dist = 1;
                }

                const force = REPULSION / (dist * dist);
                const fx = (dx / dist) * force;
                const fy = (dy / dist) * force;

                p1.vx += fx;
                p1.vy += fy;
                p2.vx -= fx;
                p2.vy -= fy;
            }
        }

        // 3. Attraction le long des relations (Ressorts)
        (this._model.relations || []).forEach((edge) => {
            if (edge.from === edge.to) return; // Ignorer les boucles réflexives
            const p1 = this.pos[edge.from];
            const p2 = this.pos[edge.to];
            if (!p1 || !p2) return;

            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const dist = Math.hypot(dx, dy) || 1;

            const force = (dist - SPRING_LENGTH) * SPRING_K;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;

            p1.vx += fx;
            p1.vy += fy;
            p2.vx -= fx;
            p2.vy -= fy;
        });

        // 4. Mise à jour des positions et calcul de l'énergie restante
        let totalVelocity = 0;

        worlds.forEach((w) => {
            const p = this.pos[w.id];
            if (this.draggedWorld && this.draggedWorld.id === w.id) {
                p.vx = 0;
                p.vy = 0;
                return;
            }

            p.vx *= DAMPING;
            p.vy *= DAMPING;

            // Limiter la vitesse maximale pour éviter les explosions numériques
            const speed = Math.hypot(p.vx, p.vy);
            if (speed > 20) {
                p.vx = (p.vx / speed) * 20;
                p.vy = (p.vy / speed) * 20;
            }

            p.x += p.vx;
            p.y += p.vy;

            // Garder les nœuds à l'intérieur du canvas
            p.x = Math.max(PADDING, Math.min(this.canvas.width - PADDING, p.x));
            p.y = Math.max(PADDING, Math.min(this.canvas.height - PADDING, p.y));

            totalVelocity += Math.abs(p.vx) + Math.abs(p.vy);
        });

        return totalVelocity;
    }

    startSimulation() {
        if (!this.canvas || !this.ctx) return;

        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
        }


        const tick = () => {
            const energy = this.applyForces();
            this.draw();

            // Continue d'animer tant que le graphe bouge ou que l'utilisateur déplace un nœud
            if (energy > 0.1 || this.draggedWorld) {
                this.animationFrameId = requestAnimationFrame(tick);
            } else {
                this.animationFrameId = null;
            }
        };

        this.animationFrameId = requestAnimationFrame(tick);
    }







}

// Enregistrement de la balise personnalisée
customElements.define('kripke-graph', KripkeModelElement);