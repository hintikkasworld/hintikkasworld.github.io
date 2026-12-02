const SVG_NS = "http://www.w3.org/2000/svg";

export class ComicsWorld extends HTMLElement {

    /**
     * 
     * @param {string} agent 
     * @returns {{x1: number, y1: number, w: number, h: number}}
     */
    getAgentRectangle(agent) {
        for (const i of this.layer.querySelectorAll("image")) {
            if (i.getAttribute("href").indexOf(`agent${agent}.png`) >= 0) {
                return {
                    x1: parseInt(i.getAttribute("x")),
                    y1: parseInt(i.getAttribute("y")),
                    w: i.getBoundingClientRect().width,
                    h: i.getBoundingClientRect().height,
                }
            }
        }
        return undefined;
    }
    constructor() {
        super();
        this.attachShadow({ mode: "open" });
        this.shadowRoot.innerHTML = `
            <style>
                :host { display: inline-block; 
                background-color: #ffd900;}
                svg { display: block;  }
                .agent {cursor: pointer; }
            </style>
            <svg width="320" height="200" viewBox="0 0 320 200" xmlns="${SVG_NS}">
                <g class="layer"></g>
            </svg>
        `;
        this.layer = this.shadowRoot.querySelector(".layer");
        this.onClickAgent = (agent) => { };
    }


    setOnClickAgent(fn) {
        this.onClickAgent = fn;
    }

    addImage(src, x = 10, y = 10, width = 80, height) {
        const img = document.createElementNS(SVG_NS, "image");
        img.setAttribute("href", src);
        img.setAttribute("x", "" + x);
        img.setAttribute("y", "" + y);
        img.setAttribute("width", "" + width);
        if (height)
            img.setAttribute("height", "" + height);

        for (const a of ["a", "b", "c"])
            if (src.indexOf(`agent${a}.png`) >= 0) {
                img.classList.add("agent");
                img.onclick = (e) => {
                    this.onClickAgent(a);
                    e.stopPropagation();
                }
            }

        this.layer.appendChild(img);
        return img;
    }

    addText(text, x = 10, y = 24) {
        const el = document.createElementNS(SVG_NS, "text");
        el.setAttribute("x", "" + x);
        el.setAttribute("y", "" + y);
        el.setAttribute("font-family", "sans-serif");
        el.setAttribute("font-size", "14px");
        el.setAttribute("color", "black");
        el.textContent = text;
        this.layer.appendChild(el);
        return el;
    }

    clear() {
        this.layer.replaceChildren();
    }
}

customElements.define("comics-world", ComicsWorld);