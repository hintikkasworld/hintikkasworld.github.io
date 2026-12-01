function tokenize(str) {
    const normStr = str
        .replace(/K_a/g, "[a]")
        .replace(/K_b/g, "[b]")
        .replace(/K_c/g, "[c]")
        .replace(/→/g, '->')
        .replace(/∧/g, '&')
        .replace(/ and /g, '&')
        .replace(/∨/g, '|')
        .replace(/ or /g, '|')
        .replace(/¬/g, '~')
        .replace(/not /g, '~')
        .replace(/not\(/g, '~(');

    const regex = /\s*(\[a\]|\[b\]|\[c\]|<a>|<b>|<c>|->|~|&|\||\(|\)|[a-z][a-z0-9_]*)\s*/g;
    const tokens = [];
    let match, lastIndex = 0;

    while ((match = regex.exec(normStr)) !== null) {
        if (match.index !== lastIndex) {
            throw new Error(`Invalid character close to "${normStr.slice(lastIndex)}"`);
        }
        tokens.push(match[1]);
        lastIndex = regex.lastIndex;
    }
    if (lastIndex !== normStr.length) {
        throw new Error(`Invalid syntax after "${normStr.slice(lastIndex)}"`);
    }
    return tokens;
}


// Parseur de formules modales -> Arbre Syntaxique Abstrait (AST)
export function parseFormula(str) {
    const tokens = tokenize(str);
    console.log(tokens)
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => { pos++; return tokens[pos - 1]; };

    function parseImp() {
        let left = parseOr();
        if (peek() === '->') {
            consume();
            return { type: 'IMP', left, right: parseImp() };
        }
        return left;
    }

    function parseOr() {
        let left = parseAnd();
        while (peek() === '|' || peek() === 'v') {
            consume();
            left = { type: 'OR', left, right: parseAnd() };
        }
        return left;
    }

    function parseAnd() {
        let left = parseUnary();
        while (peek() === '&' || peek() === '^') {
            consume();
            left = { type: 'AND', left, right: parseUnary() };
        }
        return left;
    }

    function parseUnary() {
        const t = peek();
        if (t === '~') { consume(); return { type: 'NOT', expr: parseUnary() }; }
        if (t === '[a]') { consume(); return { type: 'BOX', agent: 'a', expr: parseUnary() }; }
        if (t === '[b]') { consume(); return { type: 'BOX', agent: 'b', expr: parseUnary() }; }
        if (t === '[c]') { consume(); return { type: 'BOX', agent: 'c', expr: parseUnary() }; }
        if (t === '<a>') { consume(); return { type: 'DIA', agent: 'a', expr: parseUnary() }; }
        if (t === '<b>') { consume(); return { type: 'DIA', agent: 'b', expr: parseUnary() }; }
        if (t === '<c>') { consume(); return { type: 'DIA', agent: 'c', expr: parseUnary() }; }
        return parsePrimary();
    }

    function parsePrimary() {
        const t = consume();
        if (!t) throw new Error("Formula suddently ends");
        if (t === '(') {
            const expr = parseImp();
            if (consume() !== ')') throw new Error("Closing parenthesis ')' missing");
            return expr;
        }
        if (/^[a-z][a-z0-9_]*$/.test(t)) {
            return { type: 'PROP', name: t };
        }
        throw new Error(`Unexpected symbol: "${t}"`);
    }

    const ast = parseImp();
    if (pos < tokens.length) throw new Error(`Too many symbols: "${tokens[pos]}"`);
    return ast;
}