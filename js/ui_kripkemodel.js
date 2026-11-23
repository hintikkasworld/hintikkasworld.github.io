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
    }

    // Setter pour changer le modèle dynamiquement
    set model(newModel) {
        // On utilise structuredClone si disponible pour éviter de muter l'objet d'origine lors du drag & drop
        this._model = structuredClone(newModel);
        this.draw();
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
          height: 100%;
          min-width: 300px;
          min-height: 300px;
          position: relative;
        }
        canvas {
          display: block;
          width: 100%;
          height: 100%;
          cursor: grab;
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
    }

    disconnectedCallback() {
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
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
                    return Math.hypot(p.x - x, p.y - y) <= 32}
            );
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

    drawArrow(fromX, fromY, toX, toY, color) {
        const headlen = 12;
        const angle = Math.atan2(toY - fromY, toX - fromX);
        const radius = 32;

        const startX = fromX + Math.cos(angle) * radius;
        const startY = fromY + Math.sin(angle) * radius;
        const endX = toX - Math.cos(angle) * (radius + 4);
        const endY = toY - Math.sin(angle) * (radius + 4);

        this.ctx.beginPath();
        this.ctx.moveTo(startX, startY);
        this.ctx.lineTo(endX, endY);
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.moveTo(endX, endY);
        this.ctx.lineTo(endX - headlen * Math.cos(angle - Math.PI / 6), endY - headlen * Math.sin(angle - Math.PI / 6));
        this.ctx.lineTo(endX - headlen * Math.cos(angle + Math.PI / 6), endY - headlen * Math.sin(angle + Math.PI / 6));
        this.ctx.fillStyle = color;
        this.ctx.closePath();
        this.ctx.fill();
    }

    drawSelfLoop(x, y, color) {
        this.ctx.beginPath();
        this.ctx.arc(x, y - 36, 18, 0.2 * Math.PI, 0.8 * Math.PI, true);
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.arc(x + 14, y - 26, 4, 0, Math.PI * 2);
        this.ctx.fillStyle = color;
        this.ctx.fill();
    }

    draw() {
        if (!this.ctx || !this._model) return;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        this._model.worlds?.forEach((w) => {
            if (this.pos[w.id] == undefined) {
                this.pos[w.id] = { x: Math.random() * this.canvas.width, y: Math.random() * this.canvas.height };
            }
        });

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
            if (w1.id === w2.id) this.drawSelfLoop(p1.x, p1.y, colors[edge.agent]);
            else this.drawArrow(p1.x, p1.y, p2.x, p2.y, colors[edge.agent]);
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
            this.ctx.fillText((w.props && w.props.join(', ')) || '∅', p.x, p.y + 14);
        });
    }
}

// Enregistrement de la balise personnalisée
customElements.define('kripke-graph', KripkeModelElement);