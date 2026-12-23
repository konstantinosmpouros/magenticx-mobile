/**
 * An agent's text taken apart. `marked` only reads it into tokens. Nothing is ever
 * turned into HTML, so an answer cannot carry markup of its own.
 */
import { Marked, type Token, type Tokens } from "marked";

import { readMath } from "./math";

/** One dollar is mostly money: between two it is mathematics only when it is written like it. */
const INLINE =
  /^\\\(([^]+?)\\\)|^\$\$([^\n$]+?)\$\$|^\$(?=\S)([^$\n]*[\\^_][^$\n]*)(?<=\S)\$(?!\w)/;
const APART = /^ {0,3}(?:\$\$([^]+?)\$\$|\\\[([^]+?)\\\])[ \t]*(?:\n|$)/;
const startOf = (source: string, sign: RegExp) => {
  const at = source.search(sign);
  return at < 0 ? undefined : at;
};

const marked = new Marked({
  extensions: [
    {
      name: "formula",
      level: "block",
      start: (source) => startOf(source, /^ {0,3}(?:\$\$|\\\[)/m),
      tokenizer(source) {
        const found = APART.exec(source);
        return found
          ? { type: "formula", raw: found[0], text: readMath(found[1] ?? found[2]) }
          : undefined;
      },
    },
    {
      name: "math",
      level: "inline",
      start: (source) => startOf(source, /\\\(|\$/),
      tokenizer(source) {
        const found = INLINE.exec(source);
        return found
          ? { type: "math", raw: found[0], text: readMath(found[1] ?? found[2] ?? found[3]) }
          : undefined;
      },
    },
  ],
});

type Read = {
  tokens: Token[];
  /** The addresses it gives at its end, or anywhere else, to links in other blocks. */
  links: string;
};

/** Shorter than this a text is read whole, however often. */
const LONG = 1000;
/** `$$` that has not closed yet: it may take the blocks after it with it. */
const OPENS_FORMULA = /^ {0,3}(?:\$\$|\\\[)/;

/** The start of the long text read last that will not change, however the text goes on. */
let settled: { text: string; tokens: Token[] } | null = null;

/**
 * An answer comes a word at a time, and is read with every one. What stands before its last two
 * blocks is not read again. Two, because a list goes on with a "-" that is a paragraph at first.
 */
export function read(text: string): Read {
  const known = settled && text.startsWith(settled.text) ? settled : { text: "", tokens: [] };
  const rest = marked.lexer(text.slice(known.text.length));
  const links = JSON.stringify(rest.links);
  if (links !== "{}" && known.text) {
    // The address of a link reaches back to every block.
    settled = null;
    return read(text);
  }
  const tokens = [...known.tokens, ...rest];
  if (text.length > LONG) settled = links === "{}" ? settledIn(text, tokens) : null;
  return { tokens, links };
}

function settledIn(text: string, tokens: Token[]): typeof settled {
  const blocks = tokens.flatMap(({ type }, index) => (type === "space" ? [] : [index]));
  const open = tokens.findIndex(({ type, raw }) => type !== "formula" && OPENS_FORMULA.test(raw));
  const end = Math.min(blocks.at(-2) ?? 0, open < 0 ? Infinity : open);
  const start = tokens
    .slice(0, end)
    .map(({ raw }) => raw)
    .join("");
  // The reader may tidy what it reads. Then its pieces do not add up to the text.
  return end > 0 && text.startsWith(start) ? { text: start, tokens: tokens.slice(0, end) } : null;
}

const NAMED: Record<string, string> = {
  ...{ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", mdash: "—" },
  ...{ ndash: "–", hellip: "…", copy: "©", rarr: "→", larr: "←", times: "×", deg: "°", euro: "€" },
};

/** `&amp;` is how a page writes `&`: here there is no page. */
export const plainText = (text: string): string =>
  text.includes("&")
    ? text.replace(/&(?:#(\d{1,6})|([a-z]{2,6}));/gi, (all, code, name) => {
        if (code) return Number(code) <= 0x10ffff ? String.fromCodePoint(Number(code)) : all;
        return NAMED[name] ?? all;
      })
    : text;

/** The few marks agents borrow from the web. Anything else stays on the screen as it was written. */
export function plainMark(raw: string): string {
  if (/^<br\s*\/?>\s*$/i.test(raw)) return "\n";
  if (/^\s*<!--[^]*-->\s*$/.test(raw)) return "";
  return /^<\/?(?:sub|sup|kbd|mark|u|b|i|em|strong|small)>$/i.test(raw) ? "" : raw;
}

/** The bare words of some tokens, to be copied or measured. */
export const wordsOf = (tokens: Token[] = []): string =>
  tokens
    .map((token) => {
      if (token.type === "checkbox") return "";
      if (token.type === "br") return " ";
      if (token.type === "html") return plainMark(token.raw).replace("\n", " ");
      if (token.type === "codespan") return (token as Tokens.Codespan).text;
      if ("tokens" in token && token.tokens) return wordsOf(token.tokens);
      return plainText("text" in token ? String(token.text) : token.raw);
    })
    .join("");

export type NoteKind = "note" | "tip" | "important" | "warning" | "caution";

/** `> [!TIP]`: something to notice, not somebody's words. */
export function noteOf(quote: Tokens.Blockquote): { kind: NoteKind; tokens: Token[] } | null {
  const found = /^\s*\[!(note|tip|important|warning|caution)\][ \t]*\n?/i.exec(quote.text);
  return found
    ? {
        kind: found[1].toLowerCase() as NoteKind,
        tokens: read(quote.text.slice(found[0].length)).tokens,
      }
    : null;
}
