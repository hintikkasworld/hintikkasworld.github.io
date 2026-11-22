class ChatElement extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: flex;
          flex-direction: column;
          height: 100%;
          min-height: 250px;
          box-sizing: border-box;
          font-family: inherit;
        }

        #chat-log {
          flex: 1;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 12px;
          box-sizing: border-box;
        }

        .message {
          padding: 8px 12px;
          border-radius: 6px;
          background: #262626;
          color: #e5e5e5;
          word-break: break-word;
          white-space: pre-wrap;
        }

        .message.error {
          background: rgba(248, 113, 113, 0.15);
          border-left: 3px solid #f87171;
          color: #fca5a5;
        }

        .message.success {
          background: rgba(74, 222, 128, 0.15);
          border-left: 3px solid #4ade80;
          color: #86efac;
        }

        .message.user {
          background: #1e293b;
          border-left: 3px solid #3b82f6;
          color: #bfdbfe;
        }

        #input-bar {
          display: flex;
          gap: 8px;
          padding: 10px 12px;
          border-top: 1px solid #333;
          background: #141414;
          box-sizing: border-box;
        }

        #cmd-input {
          flex: 1;
          padding: 8px 12px;
          border-radius: 6px;
          border: 1px solid #404040;
          background: #262626;
          color: #fff;
          font-family: monospace;
          font-size: 14px;
          outline: none;
        }

        #cmd-input:focus {
          border-color: #3b82f6;
        }

        button[type="submit"] {
          padding: 8px 14px;
          border-radius: 6px;
          border: none;
          background: #3b82f6;
          color: #fff;
          font-size: 15px;
          cursor: pointer;
        }

        button[type="submit"]:hover {
          background: #2563eb;
        }

        #chat-log {
            height: 90%;
            overflow-y: auto;
            padding: 12px 20px;
            background-color: #141414;
            border-top: 1px solid #333;
            font-family: 'Fira Code', monospace;
            font-size: 0.9rem;
            line-height: 1.5;
        }

        .log-user {
            color: #888;
        }

        .log-true {
            color: #4ade80;
            font-weight: bold;
        }

        .log-false {
            color: #c09292;
            font-weight: bold;
        }

        .log-info {
            color: #60a5fa;
        }

        .log-err {
            color: #fbbf24;
        }
      </style>

      <div id="chat-log"></div>

      <form id="input-bar">
        <input
          type="text"
          id="cmd-input"
          placeholder="Type here your command, e.g. /check K p or /help"
          autocomplete="off"
        />
        <button type="submit">⮝</button>
      </form>
    `;

    this.chatLog = this.shadowRoot.getElementById('chat-log');
    this.form = this.shadowRoot.getElementById('input-bar');
    this.cmdInput = /** @type HTMLInputElement */ (this.shadowRoot.getElementById('cmd-input'));
  }

  connectedCallback() {
    this.form.addEventListener('submit', this._handleSubmit);
  }

  disconnectedCallback() {
    this.form.removeEventListener('submit', this._handleSubmit);
  }

  _handleSubmit = (e) => {
    e.preventDefault();
    const text = this.cmdInput.value.trim();
    if (!text) return;

    this.cmdInput.value = '';
    this.dispatchEvent(
      new CustomEvent('command', {
        detail: { command: text },
        bubbles: true,
        composed: true
      })
    );
  };

  scrollToBottom() {
    requestAnimationFrame(() => {
      this.chatLog.scrollTop = this.chatLog.scrollHeight;
    });
  }

  /**
   * Ajoute un message texte dans le journal.
   * @param {string | HTMLElement} msgOrElement
   * @param {string} [cls=''] Classe optionnelle (ex: 'error', 'success', 'user')
   */
  log(msgOrElement, cls = '') {
    let element = msgOrElement;
    if (typeof (msgOrElement) == "string") {
      element = document.createElement('div');
      element.className = cls ? `message ${cls}` : 'message';
      element.innerHTML = msgOrElement;
      this.chatLog.appendChild(element);
    }
    else
      this.chatLog.appendChild(msgOrElement);
    this.scrollToBottom();
  }


  clear() {
    this.chatLog.innerHTML = '';
  }

  focusInput() {
    this.cmdInput.focus();
  }
}

if (!customElements.get('chat-element')) {
  customElements.define('chat-element', ChatElement);
}