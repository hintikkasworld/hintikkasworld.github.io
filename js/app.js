import { kripkemodel, load, setKripkeModel } from './kripkemodel.js';
import { evaluateAST, checkFrameProperties } from './model_checker.js';
import { parseFormula } from './formula_parser.js';
import { parseEventModel } from './eventmodel_parser.js';
import { productUpdate } from './eventmodel.js';
import { ComicsView } from './ui_comics.js';
import { ComicsEnvironmentKripkeModel } from './ComicsEnvironment.js';
import { nl2strformula } from './nl_formula.js';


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
        chatElement.log("  /show                                 -> Show the current Kripke model");
        chatElement.log("  /check <formula>                      -> Check a formula in the pointed world");
        chatElement.log("  /announce <formula>                   -> Publicly announce a formula");
        chatElement.log("  /privatelyannounce <agent> <formula>  -> Privately announce a formula to an agent");
        chatElement.log("  /frame                                -> Show the frame properties of the currrent Kripke model (e.g. S4, S5...)");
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
          load(parts[1]);
          logModel();
        }
        catch (e) {
          chatElement.log("Unknown example to load. Type /help to see the list.", "log-err");
        }
        break;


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
        if (!formulaStr) throw new Error("Usage: /announce <formule>");
        const ast = nlFormula2AST(formulaStr);
        const res = evaluateAST(ast, kripkemodel.pointedWorld, kripkemodel);
        if (!res)
          chatElement.log("Impossible to announce since formula does not hold at the current pointed world", 'log-err');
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

      case '/frame': {
        const p = checkFrameProperties(kripkemodel);
        chatElement.log(`Property : Reflexive=${p.reflexive ? 'Yes' : 'No'} | Symetric=${p.symmetric ? 'Yes' : 'No'} | Transitive=${p.transitive ? 'Yes' : 'No'} | Euclidean=${p.euclidean ? 'Yes' : 'No'}`, 'log-info');
        chatElement.log(`Logical systems: ${p.systems}`, 'log-true');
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
    chatElement.log(`Error : ${err.message}`, "log-err");
  }
}


chatElement.log("<img height='200px' src='./img/hintikkas_world_logo.png'><br/> Welcome to Hintikka's World, a tool to explore moda logic. Type /help to start!", "log-info");


processCommand("/load muddychildren");