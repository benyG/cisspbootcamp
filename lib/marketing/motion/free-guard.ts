/**
 * The guard of the free plans' code (mission 2, piste 12; hardened at the
 * acceptance review of 16/12). The code Claude writes is drawn in Ben's
 * browser (the preview) and in the renderer, so a word list is not enough:
 * the code is scanned here, refused on anything that could leave the
 * canvas, then rewritten into the code that actually runs. Pure; tested in
 * tests/studio-free-scenes.test.ts.
 *
 * What the rewritten code cannot do:
 * - name anything outside the canvas (and it runs in a closed scope where
 *   every name it does not declare is undefined, see freeScope);
 * - reach a constructor, a prototype or the page through a property
 *   (canvas, ownerDocument…), by name or by a computed key: a computed
 *   property must be a number (checked as it runs);
 * - hide code from this scanner: no regular expression, no escape outside a
 *   quoted text, no HTML comment, no ambiguous « / »;
 * - loop for ever: every loop needs braces, and its turns are counted.
 */

/** Words the code may not contain, outside its quoted texts. */
const FORBIDDEN_WORDS = new Set([
  // Outside the canvas.
  "fetch", "XMLHttpRequest", "WebSocket", "EventSource", "Worker", "SharedWorker", "importScripts", "import", "require", "eval", "Function",
  "window", "document", "globalThis", "self", "parent", "top", "frames", "opener", "navigator", "location", "history", "localStorage", "sessionStorage", "indexedDB", "caches", "cookie",
  "setTimeout", "setInterval", "requestAnimationFrame", "queueMicrotask", "postMessage", "process", "Reflect", "Proxy", "Atomics", "WebAssembly", "Image", "Object", "Symbol", "Promise",
  // From an object to the page, or to the code of a function.
  "constructor", "prototype", "__proto__", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "canvas", "ownerDocument", "defaultView", "getRootNode", "caller", "callee",
  // What a plan has no use for.
  "this", "arguments", "with", "debugger", "async", "await", "yield", "class", "super",
]);

/** The globals a plan may use; every other name of the page is undefined for it (freeScope). */
export const FREE_GLOBALS: readonly string[] = ["Math", "Number", "String", "Array", "Boolean", "Infinity", "NaN", "undefined", "isFinite", "isNaN", "parseFloat", "parseInt"];

/** Turns of all the loops of one frame, at most. */
export const FREE_LOOP_MAX = 200_000;

/** After these words, « / » would open a regular expression and « [ » an array. */
const OPERAND_STARTERS = new Set(["return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "instanceof", "yield", "await", "let", "const", "var"]);
const CONTROL = new Set(["if", "while", "for", "with"]);
const OPS = ["...", ">>>=", "**=", "===", "!==", "&&=", "||=", "??=", "<<=", ">>=", ">>>", "?.", "==", "!=", "<=", ">=", "&&", "||", "??", "**", "++", "--", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "=>", "<<", ">>"];
const NEWLINE = /[\n\r\u2028\u2029]/;

type Token = { kind: "id" | "num" | "str" | "punc"; text: string; nl: boolean; ctl?: boolean };

class Refused extends Error {}

/** Index just after the quoted text that starts at i. */
function skipQuoted(code: string, i: number): number {
  const q = code[i]!;
  let j = i + 1;
  while (j < code.length && code[j] !== q) {
    if (q !== "`" && NEWLINE.test(code[j]!)) throw new Refused("Texte entre guillemets non fermé.");
    if (q === "`" && code[j] === "$" && code[j + 1] === "{") {
      j = skipExpression(code, j + 2) + 1;
      continue;
    }
    j += code[j] === "\\" ? 2 : 1;
  }
  if (j >= code.length) throw new Refused("Texte entre guillemets non fermé.");
  return j + 1;
}

/** Index of the brace that closes a template's expression starting at i. */
function skipExpression(code: string, i: number): number {
  let depth = 1;
  let j = i;
  while (j < code.length) {
    const c = code[j]!;
    if (c === '"' || c === "'" || c === "`") {
      j = skipQuoted(code, j);
      continue;
    }
    if (c === "{") depth++;
    if (c === "}" && --depth === 0) return j;
    j++;
  }
  throw new Refused("Gabarit de texte non fermé.");
}

/** The code's tokens; a template literal becomes a concatenation of its parts, its expressions scanned like the rest. */
function scan(code: string): Token[] {
  const out: Token[] = [];
  const parens: boolean[] = [];
  let nl = false;
  let i = 0;
  const push = (t: Omit<Token, "nl">) => {
    out.push({ ...t, nl });
    nl = false;
  };
  while (i < code.length) {
    const c = code[i]!;
    if (NEWLINE.test(c)) {
      nl = true;
      i++;
      continue;
    }
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (code.startsWith("<!--", i) || code.startsWith("-->", i)) throw new Refused("Commentaire HTML interdit.");
    if (code.startsWith("//", i)) {
      while (i < code.length && !NEWLINE.test(code[i]!)) i++;
      continue;
    }
    if (code.startsWith("/*", i)) {
      const end = code.indexOf("*/", i + 2);
      if (end < 0) throw new Refused("Commentaire non fermé.");
      if (NEWLINE.test(code.slice(i, end))) nl = true;
      i = end + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      const end = skipQuoted(code, i);
      push({ kind: "str", text: code.slice(i, end) });
      i = end;
      continue;
    }
    if (c === "`") {
      // `a${x}b` runs as (`a` + (x) + `b`).
      push({ kind: "punc", text: "(" });
      let j = i + 1;
      let chunk = "";
      for (;;) {
        if (j >= code.length) throw new Refused("Gabarit de texte non fermé.");
        const d = code[j]!;
        if (d === "\\") {
          chunk += code.slice(j, j + 2);
          j += 2;
          continue;
        }
        if (d === "`") {
          j++;
          break;
        }
        if (d === "$" && code[j + 1] === "{") {
          const end = skipExpression(code, j + 2);
          const inner = scan(code.slice(j + 2, end));
          if (!inner.length) throw new Refused("Expression vide dans un gabarit de texte.");
          push({ kind: "str", text: "`" + chunk + "`" });
          push({ kind: "punc", text: "+" });
          push({ kind: "punc", text: "(" });
          out.push(...inner);
          push({ kind: "punc", text: ")" });
          push({ kind: "punc", text: "+" });
          chunk = "";
          j = end + 1;
          continue;
        }
        chunk += d;
        j++;
      }
      push({ kind: "str", text: "`" + chunk + "`" });
      push({ kind: "punc", text: ")" });
      i = j;
      continue;
    }
    const word = /^[\p{L}\p{Nl}_$][\p{L}\p{Nl}\p{Mn}\p{Mc}\p{Nd}\p{Pc}_$]*/u.exec(code.slice(i));
    if (word) {
      push({ kind: "id", text: word[0] });
      i += word[0].length;
      continue;
    }
    const num = /^(?:0[xXbBoO][0-9a-fA-F_]+n?|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?n?|\.\d[\d_]*(?:[eE][+-]?\d+)?)/.exec(code.slice(i));
    if (num) {
      push({ kind: "num", text: num[0] });
      i += num[0].length;
      continue;
    }
    if (c === "\\") throw new Refused("Échappement interdit hors d'un texte entre guillemets.");
    if (c === "/") {
      const prev = out[out.length - 1];
      const division = prev && (prev.kind === "num" || prev.kind === "str" || (prev.kind === "id" && !OPERAND_STARTERS.has(prev.text)) || prev.text === "]" || (prev.text === ")" && !prev.ctl));
      if (!division) throw new Refused("Expression régulière interdite (ou « / » ambigu : mettez la division entre parenthèses).");
    }
    const op = OPS.find((o) => code.startsWith(o, i)) ?? c;
    if (op === "(") {
      const prev = out[out.length - 1];
      parens.push(Boolean(prev && prev.kind === "id" && CONTROL.has(prev.text)));
      push({ kind: "punc", text: op });
    } else if (op === ")") {
      push({ kind: "punc", text: op, ctl: parens.pop() ?? false });
    } else push({ kind: "punc", text: op });
    i += op.length;
  }
  return out;
}

/** Index of the token that closes the bracket opened at i. */
function closing(tokens: Token[], i: number): number {
  const open = tokens[i]!.text;
  const close = open === "(" ? ")" : open === "[" ? "]" : "}";
  let depth = 0;
  for (let j = i; j < tokens.length; j++) {
    const t = tokens[j]!.text;
    if (tokens[j]!.kind !== "punc") continue;
    if (t === open) depth++;
    else if (t === close && --depth === 0) return j;
  }
  throw new Refused(`« ${open} » non fermé.`);
}

/**
 * The code that runs, or why it is refused. The rewritten code calls __k on
 * every computed property and __g at every turn of a loop. Pure.
 */
export function guardFreeCode(code: string): { ok: true; code: string } | { ok: false; problems: string[] } {
  let tokens: Token[];
  try {
    tokens = scan(code);
  } catch (e) {
    return { ok: false, problems: [e instanceof Refused ? e.message : "Code illisible."] };
  }
  const problems = new Set<string>();
  const out: string[] = [];
  /** Open brackets: its text, and for a brace whether it is a loop's body (do) or an object's. */
  const stack: Array<{ text: string; member?: boolean; doBody?: boolean }> = [];
  let afterDoBody = false;
  const emit = (t: Token, text = t.text) => out.push((t.nl ? "\n" : " ") + text);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    const prev = tokens[i - 1];
    const next = tokens[i + 1];
    const wasAfterDo = afterDoBody;
    afterDoBody = false;
    if (t.kind === "id") {
      if (FORBIDDEN_WORDS.has(t.text)) problems.add(`Mot interdit : ${t.text}.`);
      if (t.text.startsWith("__")) problems.add(`Nom interdit : ${t.text}.`);
      if ((t.text === "for" || t.text === "while") && !(t.text === "while" && wasAfterDo)) {
        if (next?.text !== "(") {
          problems.add("Boucle mal formée.");
          continue;
        }
        const end = closing(tokens, i + 1);
        if (tokens[end + 1]?.text !== "{") problems.add("Une boucle doit avoir des accolades.");
        else tokens[end + 1] = { ...tokens[end + 1]!, text: "{ __g();" };
      }
      if (t.text === "do") {
        if (next?.text !== "{") problems.add("Une boucle doit avoir des accolades.");
        else {
          emit(t);
          emit(next, "{ __g();");
          stack.push({ text: "{", doBody: true });
          i++;
          continue;
        }
      }
      emit(t);
      continue;
    }
    if (t.kind === "str") {
      const inObject = stack[stack.length - 1]?.text === "{";
      if (inObject && (prev?.text === "{" || prev?.text === ",") && next?.text === ":") problems.add("Clé d'objet entre guillemets interdite.");
      emit(t);
      continue;
    }
    if (t.kind === "num") {
      emit(t);
      continue;
    }
    // Punctuation.
    if (t.text === "[") {
      const member = prev !== undefined && ((prev.kind === "id" && !OPERAND_STARTERS.has(prev.text)) || prev.kind === "num" || prev.kind === "str" || prev.text === ")" || prev.text === "]" || prev.text === "?.");
      if (prev?.text === "}") problems.add("« [ » après « } » est ambigu.");
      if (!member && stack[stack.length - 1]?.text === "{" && (prev?.text === "{" || prev?.text === ",")) problems.add("Clé d'objet calculée interdite.");
      stack.push({ text: "[", member });
      emit(t, member ? "[__k(" : "[");
      continue;
    }
    if (t.text === "]") {
      const open = stack.pop();
      emit(t, open?.member ? ")]" : "]");
      continue;
    }
    if (t.text === "(" || t.text.startsWith("{")) {
      stack.push({ text: t.text.startsWith("{") ? "{" : "(" });
      emit(t);
      continue;
    }
    if (t.text === ")" || t.text === "}") {
      const open = stack.pop();
      if (open?.doBody) afterDoBody = true;
      emit(t);
      continue;
    }
    if ((t.text === "." || t.text === "?.") && next?.kind === "id" && FORBIDDEN_WORDS.has(next.text)) problems.add(`Propriété interdite : ${next.text}.`);
    if (t.text === "#" || t.text === "@") problems.add(`Caractère interdit : ${t.text}.`);
    emit(t);
  }
  if (problems.size) return { ok: false, problems: [...problems] };
  return { ok: true, code: out.join("").trim() };
}

/** Checks a computed property: a number only. */
export function freeIndex(k: unknown): number {
  if (typeof k !== "number") throw new Error("Propriété calculée non numérique.");
  return k;
}

/** A loop counter for one frame: it stops the frame after FREE_LOOP_MAX turns. */
export function freeLoopGuard(max = FREE_LOOP_MAX): () => void {
  let turns = 0;
  return () => {
    if (++turns > max) throw new Error("Boucle trop longue.");
  };
}

/**
 * The scope a plan's code runs in: it answers for every name the code does
 * not declare, so nothing of the page is reached by name (not even an
 * element by its id); only FREE_GLOBALS and the index check are given.
 */
export function freeScope(): object {
  const allowed = new Map<string, unknown>(FREE_GLOBALS.map((n) => [n, (globalThis as Record<string, unknown>)[n]]));
  allowed.set("__k", freeIndex);
  return new Proxy(Object.create(null) as object, {
    has: () => true,
    get: (_t, key) => (typeof key === "string" ? allowed.get(key) : undefined),
    set: () => true,
    defineProperty: () => true,
    deleteProperty: () => true,
    getOwnPropertyDescriptor: () => undefined,
  });
}
