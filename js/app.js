import { evaluateAST, checkFrameProperties } from './logic.js';
import { parseFormula } from './parser.js';

// État initial du modèle de Kripke
let model = {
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

const chatLog = document.getElementById('chat-log');
const cmdInput = document.getElementById('cmd-input');

function log(msg, cls = '') {
  const div = document.createElement('div');
  div.className = cls;
  div.textContent = msg;
  chatLog.appendChild(div);
  chatLog.scrollTop = chatLog.scrollHeight;
}


function logModel() {
  const element = document.createElement('kripke-graph');
  element.model = model;
  chatLog.appendChild(element);
  chatLog.scrollTop = chatLog.scrollHeight;

}

document.querySelectorAll('.sym-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    cmdInput.value += btn.dataset.sym;
    cmdInput.focus();
  });
});

function resetStatuses() {
  model.worlds.forEach(w => w.status = null);
}

function processCommand(raw) {
  const text = raw.trim();
  if (!text) return;
  log(`> ${text}`, 'log-user');

  const parts = text.split(/\s+/);
  const cmd = parts[0];

  try {
    switch (cmd) {
      case '/help':
        log("Commands:", "log-info");
        log("  /show                   -> Show the current Kripke model");
        log("  /eval <w> <formule>     -> Check a formula at a given world (e.g. /eval w0 [](p -> <>q))");
        log("  /check <formule>        -> Check a formula in all worlds");
        log("  /frame                  -> Show the frame properties of the currrent Kripke model (e.g. S4, S5...)");
        break;

      case '/show':
        logModel();
        break;



      case '/eval': {
        const wId = parts[1];
        const formulaStr = parts.slice(2).join(' ');
        if (!wId || !formulaStr) throw new Error("Usage: /eval <monde> <formule>");
        const ast = parseFormula(formulaStr);
        const res = evaluateAST(ast, wId, model);
        resetStatuses();
        const w = model.worlds.find(w => w.id === wId);
        if (w) w.status = res;
        logModel();
        if (res)
          log(`We have ${wId} ⊨ ${formulaStr}`, 'log-true');
        else
          log(`We have ${wId} ⊭ ${formulaStr}`, 'log-false');
        break;
      }

      case '/check': {
        const formulaStr = parts.slice(1).join(' ');
        if (!formulaStr) throw new Error("Usage: /check <formule>");
        const ast = parseFormula(formulaStr);
        let allTrue = true;
        model.worlds.forEach(w => {
          w.status = evaluateAST(ast, w.id, model);
          if (!w.status) allTrue = false;
        });
        logModel();
        log(`Formula "${formulaStr}" : ${allTrue ? 'VALID in all worlds' : 'NON VALID everywhere'}`, allTrue ? 'log-true' : 'log-false');
        break;
      }

      case '/frame': {
        const p = checkFrameProperties(model);
        log(`Property : Reflexive=${p.reflexive ? 'Yes' : 'No'} | Symetric=${p.symmetric ? 'Yes' : 'No'} | Transitive=${p.transitive ? 'Yes' : 'No'} | Euclidean=${p.euclidean ? 'Yes' : 'No'}`, 'log-info');
        log(`Logical systems: ${p.systems}`, 'log-true');
        break;
      }

      default:
        log("Unknown command. Type /help to see the list.", "log-err");
    }
  } catch (err) {
    log(`Error : ${err.message}`, "log-err");
  }
}

document.getElementById('input-bar').addEventListener('submit', e => {
  e.preventDefault();
  processCommand(cmdInput.value);
  cmdInput.value = '';
});

log("Welcome to Hintikka's World. Type /help to start!", "log-info");
