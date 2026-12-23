/** Code to be read on a phone. In black and white: what is said beside it is quiet, what a change adds stands out. */

export type CodeTone = "plain" | "quiet" | "added" | "gone";
export type CodePart = { text: string; tone: CodeTone };

const NAMES: Record<string, string> = {
  ...{ py: "Python", python: "Python", js: "JavaScript", javascript: "JavaScript", jsx: "JSX" },
  ...{ ts: "TypeScript", typescript: "TypeScript", tsx: "TSX", json: "JSON", yaml: "YAML" },
  ...{ yml: "YAML", toml: "TOML", bash: "Shell", sh: "Shell", shell: "Shell", zsh: "Shell" },
  ...{ powershell: "PowerShell", ps1: "PowerShell", sql: "SQL", html: "HTML", css: "CSS" },
  ...{ md: "Markdown", markdown: "Markdown", csv: "CSV", xml: "XML", go: "Go", rust: "Rust" },
  ...{ rs: "Rust", java: "Java", kotlin: "Kotlin", swift: "Swift", c: "C", cpp: "C++" },
  ...{ csharp: "C#", cs: "C#", php: "PHP", ruby: "Ruby", rb: "Ruby", diff: "Diff" },
  ...{ dockerfile: "Dockerfile", http: "HTTP", r: "R", lua: "Lua" },
};
const HASH = /^(py|python|bash|sh|shell|zsh|powershell|ps1|yaml|yml|toml|ruby|rb|r|dockerfile)$/;
const SLASH =
  /^(js|javascript|jsx|ts|typescript|tsx|java|kotlin|swift|c|cpp|csharp|cs|go|rust|rs|php|css)$/;
const DASH = /^(sql|lua)$/;
const PAGE = /^(html|xml)$/;

/** ` ```python title="x" ` → `python`. */
export const languageOf = (info = ""): string =>
  info
    .trim()
    .split(/[\s{:]/)[0]
    .toLowerCase();
/** Nothing for one nobody has a name for, or plain text. */
export const languageName = (language: string): string | undefined => NAMES[language];

const STRING = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|` + "`(?:\\\\.|[^`\\\\])*`";
const besideIn = (language: string): string | null => {
  if (HASH.test(language)) return String.raw`(?<=^|\s)#.*`;
  if (SLASH.test(language)) return String.raw`(?<![:\w])\/\/.*|\/\*[^]*?\*\/`;
  if (DASH.test(language)) return "--.*";
  return PAGE.test(language) ? "<!--[^]*?-->" : null;
};

export function partsOf(code: string, language: string): CodePart[] {
  if (language === "diff")
    return code.split(/(?<=\n)/).map((text) => ({
      text,
      tone: /^\+(?!\+\+)/.test(text)
        ? "added"
        : /^-(?!--)/.test(text)
          ? "gone"
          : /^(@@|\+\+\+|---)/.test(text)
            ? "quiet"
            : "plain",
    }));
  const beside = besideIn(language);
  if (!beside) return [{ text: code, tone: "plain" }];
  const parts: CodePart[] = [];
  let from = 0;
  // Words in quotes are read first: a `#` inside them says nothing.
  for (const found of code.matchAll(new RegExp(`(?:${STRING})|(${beside})`, "gm"))) {
    if (found[1] === undefined) continue;
    if (found.index > from) parts.push({ text: code.slice(from, found.index), tone: "plain" });
    parts.push({ text: found[1], tone: "quiet" });
    from = found.index + found[1].length;
  }
  if (from < code.length) parts.push({ text: code.slice(from), tone: "plain" });
  return parts;
}

/** The longest piece of a code word that never breaks in two. */
const PIECE = 16;

/** A long name or path cut where a line may break: after a slash, a dot, a dash. */
export function piecesOf(word: string): string[] {
  if (word.length <= PIECE + 8) return [word];
  const pieces: string[] = [];
  for (const bit of word.match(/[^/\\._\-,:=& ]*[/\\._\-,:=& ]*/g) ?? []) {
    const last = pieces.length - 1;
    if (last >= 0 && pieces[last].length + bit.length <= PIECE) pieces[last] += bit;
    else for (let at = 0; at < bit.length; at += PIECE) pieces.push(bit.slice(at, at + PIECE));
  }
  return pieces;
}
