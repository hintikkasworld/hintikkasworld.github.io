import { examples, kripkemodel, load, setKripkeModel } from './examples.js';
import { evaluateAST } from './model_checker.js';
import { parseFormula } from './formula_parser.js';
import { parseEventModel } from './eventmodel_parser.js';
import { productUpdate } from './eventmodel.js';
import { ComicsView } from './ui_comics.js';
import { ComicsEnvironmentKripkeModel, ComicsEnvironmentSymbolicKripkeModel } from './ComicsEnvironment.js';
import { nl2strformula } from './nl_formula.js';
import { parseJSON5 } from './json_parser.js';


const chatElement = /** @type {ChatElement} */ (document.querySelector("chat-element"));

function logModel() {
  const comics = /** @type {ComicsView} */ (document.createElement('comics-view'));

  if (kripkemodel.worlds) {
    comics.env = new ComicsEnvironmentKripkeModel(kripkemodel);

    const kripkemodelElement = /** @type {KripkeModelElement} */ (document.createElement('kripke-graph'));
    kripkemodelElement.model = kripkemodel;

    const element = document.createElement("div");
    element.classList.add("log-row");
    element.appendChild(comics);
    element.appendChild(kripkemodelElement);
    chatElement.log(element);

  }
  else {
    comics.env = new ComicsEnvironmentSymbolicKripkeModel(kripkemodel);

    const element = document.createElement("div");
    element.classList.add("log-row");
    element.appendChild(comics);
    chatElement.log(element);

  }

}



function nlFormula2AST(nlString) {
  return parseFormula(nl2strformula(nlString));
}




chatElement.addEventListener('command', (e) => {
  processCommand(e.detail.command);
});



/**
 * @type {{name: string, help: string, usage: string, details?: string, exec: any}[]}
 */
const commands = [
  {
    name: '/help',
    usage: '/help',
    help: 'Show help',
    exec: () => {
      chatElement.log("Commands:", "log-info");
      for (const c of commands) {
        chatElement.log(`  ${c.usage.padEnd(36)} -> ${c.help}`);
        if (c.details) {
          chatElement.log(`   ${c.details}`);
        }
      }
    }
  },

  {
    name: '/clear',
    usage: '/clear',
    help: 'Clear the console/terminal',
    exec: () => chatElement.clear()
  },

  {
    name: '/show',
    usage: '/show',
    help: 'Show the current Kripke model',
    exec: () => {
      logModel();
      console.log(kripkemodel);
    }
  },

  {
    name: '/showJSON',
    usage: '/showJSON',
    help: 'Show the JSON of the current Kripke model',
    exec: () => {
      chatElement.log(JSON.stringify(kripkemodel));
    }
  },

  {
    name: '/load',
    usage: '/load muddychildren',
    help: 'Load an example',
    details: 'Available examples are: ' + Object.keys(examples).join(", "),
    exec: (parts) => {
      try {
        const argument = parts.slice(1).join(' ');
        if (argument == "") {
          for (const e in examples) {
            const button = document.createElement("button");
            button.innerText = e;
            button.onclick = () => processCommand(`/load ${e}`);
            chatElement.log(button);
          }
        }
        else {
          load(argument);
          logModel();
        }
      } catch (e) {
        console.log(e);
        chatElement.log("Unknown example to load. Type /help to see the list.", "log-err");
      }
    }
  },

  {
    name: '/loadJSON',
    usage: '/loadJSON {...}',
    help: 'Load a custom example',
    details: '{...} is the JSON format for an epistemic model',
    exec: (parts) => {
      try {
        const argument = parts.slice(1).join(' ');
        if (argument.startsWith("{")) {
          setKripkeModel(parseJSON5(argument));
        } else {
          logModel();
        }
      } catch (e) {
        console.log(e);
        chatElement.log("Error in loading the Kripke model", "log-err");
      }
    }
  },

  {
    name: '/check',
    usage: '/check <formula>',
    help: 'Check a formula in the pointed world',
    details: 'Examples of formulas: mud_a, a knows that b is muddy, not (mud_a and K_b mud_b)',
    exec: (parts) => {
      const wId = kripkemodel.pointedWorld;
      const formulaStr = parts.slice(1).join(' ');
      if (!formulaStr) throw new Error("Usage: /check <formula>");
      const ast = nlFormula2AST(formulaStr);
      const res = evaluateAST(ast, wId, kripkemodel);
      if (res) {
        chatElement.log(`We have ${wId} ⊨ ${formulaStr}`, 'log-true');
      } else {
        chatElement.log(`We have ${wId} ⊭ ${formulaStr}`, 'log-false');
      }
    }
  },

  {
    name: '/announce',
    usage: '/announce <formula>',
    help: 'Publicly announce a formula',
    exec: (parts) => {
      const formulaStr = parts.slice(1).join(' ');
      if (!formulaStr) throw new Error("Usage: /announce <formula>");
      const ast = nlFormula2AST(formulaStr);
      const res = evaluateAST(ast, kripkemodel.pointedWorld, kripkemodel);
      if (!res) {
        throw new Error("Impossible to announce since formula does not hold at the current pointed world");
      }
      const worlds = kripkemodel.worlds.filter((w) => evaluateAST(ast, w.id, kripkemodel));
      const worldIds = new Set(worlds.map((w) => w.id));

      setKripkeModel({
        pointedWorld: kripkemodel.pointedWorld,
        worlds,
        edges: kripkemodel.edges.filter((e) => worldIds.has(e.from) && worldIds.has(e.to))
      });

      logModel();
    }
  },

  {
    name: '/privatelyannounce',
    usage: '/privatelyannounce <agent> <formula>',
    help: 'Privately announce a formula to an agent',
    details: 'Example: /privatelyannounce a K_b mud_a',
    exec: (parts) => {
      const agent = parts[1];
      const formulaStr = parts.slice(2).join(' ');
      if (!formulaStr) throw new Error("Usage: /privatelyannounce <agent> <formula>");

      const others = ["a", "b", "c"].filter(a => a != agent);
      const eventModel = parseEventModel(`
        e ? ${nl2strformula(formulaStr)}
        f ? true
        -> e
        e -${agent}-> e
        e -${others[0]}-> f
        e -${others[1]}-> f
        f -a-> f
        f -b-> f
        f -c-> f
      `);

      console.log(eventModel);
      setKripkeModel(productUpdate(kripkemodel, eventModel));
      logModel();
    }
  },
  {
    name: "/welcome",
    usage: "/welcome",
    help: "Show the warm welcome message of Hintikka's world!",
    exec: () =>
      chatElement.log("<img height='200px' src='./img/hintikkas_world_logo.png'><br/> Welcome to Hintikka's World, a tool to explore moda logic. Type /help to start!", "log-info")
  }
];


function processCommand(raw) {
  const text = raw.trim();
  if (!text) return;
  chatElement.log(`> ${text}`, 'log-user');

  const parts = text.split(/\s+/);
  const cmd = parts[0];

  try {
    const command = commands.find((c) => c.name === cmd);

    if (command) {
      command.exec(parts);
    } else {
      try {
        const formulaStr = nl2strformula(text);
        processCommand(`/check ${formulaStr}`);
      } catch (e) {
        chatElement.log("Unknown command. Type /help to see the list.", "log-err");
      }
    }
  } catch (err) {
    chatElement.log(`Error: ${err.message}`, "log-err");
  }
}



processCommand("/welcome");
processCommand("/load");