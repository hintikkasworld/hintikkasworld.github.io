import { kripkemodel, load, setKripkeModel } from './kripkemodel.js';
import { evaluateAST } from './model_checker.js';
import { parseFormula } from './formula_parser.js';
import { parseEventModel } from './eventmodel_parser.js';
import { productUpdate } from './eventmodel.js';
import { ComicsView } from './ui_comics.js';
import { ComicsEnvironmentKripkeModel } from './ComicsEnvironment.js';
import { nl2strformula } from './nl_formula.js';
import { parseJSON5 } from './json_parser.js';


const chatElement = /** @type {ChatElement} */ (document.querySelector("chat-element"));

function logModel() {
  const comics = /** @type {ComicsView} */ (document.createElement('comics-view'));
  comics.env = new ComicsEnvironmentKripkeModel(kripkemodel);

  const kripkemodelElement = /** @type {KripkeModelElement} */ (document.createElement('kripke-graph'));
  kripkemodelElement.model = kripkemodel;

  const element = document.createElement("div");
  element.classList.add("log-row");
  element.appendChild(comics);
  element.appendChild(kripkemodelElement);

  chatElement.log(element);


}



function nlFormula2AST(nlString) {
  return parseFormula(nl2strformula(nlString));
}




chatElement.addEventListener('command', (e) => {
  processCommand(e.detail.command);
});


function processCommand(raw) {
  const text = raw.trim();
  if (!text) return;
  chatElement.log(`> ${text}`, 'log-user');

  const parts = text.split(/\s+/);
  const cmd = parts[0];

  try {
    switch (cmd) {
      case '/help':
        chatElement.log("Commands:", "log-info");
        chatElement.log("  /load muddychildren                   -> Load an example");
        chatElement.log("   Available examples are: muddychildren, twohats ");
        chatElement.log("  /loadJSON {...}                   -> Load a custom example");
        chatElement.log("   {...} is the JSON format for an epistemic model ");
        chatElement.log("  /show                                 -> Show the current Kripke model");
        chatElement.log("  /showJSON                                 -> Show the JSON of the current Kripke model");
        chatElement.log("  /check <formula>                      -> Check a formula in the pointed world");
        chatElement.log("               Examples of formulas:  mud_a, a knows that b is muddy, not (mud_a and K_b mud_b)");
        chatElement.log("  /announce <formula>                   -> Publicly announce a formula");
        chatElement.log("  /privatelyannounce <agent> <formula>  -> Privately announce a formula to an agent");
        chatElement.log("               Example:  /privatelyannounce a K_b mud_a");

        chatElement.log("  /clear                                -> Clear the terminal");

        break;

      case '/clear':
        chatElement.clear();
        break;


      case '/show':
        logModel();
        console.log(kripkemodel);
        break;


      case '/load':
        try {
          const argument = parts.slice(1).join(' ');
          load(argument);
          logModel();
        }
        catch (e) {
          console.log(e)
          chatElement.log("Unknown example to load. Type /help to see the list.", "log-err");
        }
        break;


      case '/loadJSON':
        try {
          const argument = parts.slice(1).join(' ');
          if (argument.startsWith("{"))
            setKripkeModel(parseJSON5(argument));
          else
            logModel();
        }
        catch (e) {
          console.log(e)
          chatElement.log("Error in loading the Kripke model", "log-err");
        }
        break;


      case '/showJSON': {
        chatElement.log(JSON.stringify(kripkemodel));
        break;
      }

      case '/check': {
        const wId = kripkemodel.pointedWorld;
        const formulaStr = parts.slice(1).join(' ');
        if (!formulaStr) throw new Error("Usage: /check <formule>");
        const ast = nlFormula2AST(formulaStr);
        const res = evaluateAST(ast, wId, kripkemodel);
        if (res)
          chatElement.log(`We have ${wId} ⊨ ${formulaStr}`, 'log-true');
        else
          chatElement.log(`We have ${wId} ⊭ ${formulaStr}`, 'log-false');
        break;
      }

      case '/announce': {
        const formulaStr = parts.slice(1).join(' ');
        if (!formulaStr) throw new Error("Usage: /announce <formula>");
        const ast = nlFormula2AST(formulaStr);
        const res = evaluateAST(ast, kripkemodel.pointedWorld, kripkemodel);
        if (!res)
          throw Error("Impossible to announce since formula does not hold at the current pointed world");
        const worlds = kripkemodel.worlds.filter((w) => evaluateAST(ast, w.id, kripkemodel));
        const worldIds = new Set(worlds.map((w) => w.id));

        setKripkeModel({
          pointedWorld: kripkemodel.pointedWorld,
          worlds,
          relations: kripkemodel.relations.filter((e) => worldIds.has(e.from) && worldIds.has(e.to))
        });

        logModel();

        break;
      }


      case '/privatelyannounce': {
        const agent = parts[1];
        const formulaStr = parts.slice(2).join(' ');
        if (!formulaStr) throw new Error("Usage: /announce <agent> <formule>");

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

        break;
      }

      default:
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


chatElement.log("<img height='200px' src='./img/hintikkas_world_logo.png'><br/> Welcome to Hintikka's World, a tool to explore moda logic. Type /help to start!", "log-info");


processCommand("/load muddychildren");