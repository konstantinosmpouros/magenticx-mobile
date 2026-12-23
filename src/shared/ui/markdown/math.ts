/** Mathematics as a person writes it in a line. Only what plain letters can show: no pictures of formulas. */

const SIGNS: Record<string, string> = {
  ...{ alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", zeta: "ζ" },
  ...{ eta: "η", theta: "θ", iota: "ι", kappa: "κ", lambda: "λ", mu: "μ", nu: "ν", xi: "ξ" },
  ...{ pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", varphi: "φ", chi: "χ", psi: "ψ" },
  ...{ omega: "ω", Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π" },
  ...{ Sigma: "Σ", Phi: "Φ", Psi: "Ψ", Omega: "Ω", cdot: "·", times: "×", div: "÷", pm: "±" },
  ...{ mp: "∓", le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈" },
  ...{ equiv: "≡", sim: "~", propto: "∝", infty: "∞", partial: "∂", nabla: "∇", sum: "∑" },
  ...{ prod: "∏", int: "∫", in: "∈", notin: "∉", subset: "⊂", subseteq: "⊆", cup: "∪" },
  ...{ cap: "∩", emptyset: "∅", forall: "∀", exists: "∃", neg: "¬", land: "∧", lor: "∨" },
  ...{ to: "→", rightarrow: "→", leftarrow: "←", Rightarrow: "⇒", implies: "⇒", iff: "⇔" },
  ...{ mapsto: "↦", ldots: "…", cdots: "⋯", dots: "…", circ: "∘", angle: "∠", perp: "⊥" },
  ...{ parallel: "∥", mid: "|", quad: "  ", qquad: "    ", langle: "⟨", rangle: "⟩" },
};
const UP = { from: "0123456789+-=()nixyabcdekmpt", to: "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱˣʸᵃᵇᶜᵈᵉᵏᵐᵖᵗ" };
const DOWN = { from: "0123456789+-=()aeijknmpstx", to: "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑᵢⱼₖₙₘₚₛₜₓ" };
/** In braces, with at most one more pair inside. */
const GROUP = String.raw`\{((?:[^{}]|\{[^{}]*\})*)\}`;

const small = (text: string, { from, to }: typeof UP, sign: string): string => {
  const letters = [...text.trim()];
  if (letters.every((letter) => from.includes(letter)))
    return letters.map((letter) => [...to][from.indexOf(letter)]).join("");
  return letters.length === 1 ? sign + letters[0] : `${sign}(${letters.join("")})`;
};
const one = (text: string): string => (/^[\p{L}\p{N}.]*$/u.test(text) ? text : `(${text})`);

export function readMath(tex: string): string {
  let text = tex
    .trim()
    .replace(/\\(?:begin|end)\{[^}]*\}(?:\{[^}]*\})?/g, "")
    .replace(/\\(?:left|right|displaystyle|limits|big|Big)(?![a-zA-Z])/g, "")
    .replace(
      new RegExp(
        String.raw`\\(?:text|mathrm|mathbf|mathit|mathbb|mathcal|operatorname)${GROUP}`,
        "g",
      ),
      "$1",
    );
  // From the inside out: what a fraction holds may be one too.
  for (let before = ""; before !== text;) {
    before = text;
    text = text
      .replace(new RegExp(String.raw`\\[dt]?frac${GROUP}${GROUP}`, "g"), (_all, up, down) =>
        [up, down].map((part: string) => one(part.trim())).join("/"),
      )
      .replace(new RegExp(String.raw`\\sqrt${GROUP}`, "g"), (_all, of) => `√${one(of.trim())}`);
  }
  return text
    .replace(/\\([a-zA-Z]+)/g, (_all, name) => SIGNS[name] ?? name)
    .replace(/\\\\/g, "\n")
    .replace(/\\[,;:! ]/g, " ")
    .replace(/\\([{}%$#&_|])/g, "$1")
    .replace(new RegExp(String.raw`\^(?:${GROUP}|(\S))`, "g"), (_all, group, letter) =>
      small(group ?? letter, UP, "^"),
    )
    .replace(new RegExp(String.raw`_(?:${GROUP}|(\S))`, "g"), (_all, group, letter) =>
      small(group ?? letter, DOWN, "_"),
    )
    .replace(/[{}&]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
}
