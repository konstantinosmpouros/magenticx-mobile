import { read } from "@/shared/ui/markdown/read";

const OPENING = `# Rivers\n\n${"A river carries water to the sea. ".repeat(20)}\n\n${"It also carries sand. ".repeat(20)}\n\n`;
/** What agents write, and what may turn into something else as it goes on. */
const ANSWERS = [
  "- one\n- two\n\n- three, after a gap\n\n  still three\n\nAfter the list.\n\n1. first\n2. second\n\n\n3. third\n   - inside\n\nEnd.\n\nLast words.",
  "```ts\nconst a = 1;\n\nconst b = 2;\n```\n\nText\n===\n\nMore\n---\n\n***\n\n    indented\n\n    code\n\nEnd.\n\nLast.",
  "| a | b |\n| - | - |\n| 1 | 2 |\n\n> quoted\nstill quoted\n\n> [!TIP]\n> Look here.\n\n<!-- a\n\nnote -->\n\n<b>bold</b> end.\n\nLast.",
  "$$\nx^2\n\ny\n\nz\n\nw\n$$\n\nThen \\(a_1\\) and text.\n\n\\[\nz\n\\]\n\nIt costs $5.\n\nLast words here.",
  "See [the site][1] and [another][two].\n\nWords between.\n\nMore words.\n\n[1]: https://example.com\n\nOn it goes.\n\n[two]: https://example.org\n\nEnd.",
  "Line one  \nline two\r\n\r\nWindows lines\r\n\r\n* star\r\n* star\r\n\r\n\ttabbed\r\n\r\nEnd.\r\n\r\nLast.",
];

it("reads an answer that grows letter by letter as it would read it whole", () => {
  for (const answer of ANSWERS) {
    const text = OPENING + answer;
    for (let end = OPENING.length - 40; end <= text.length; end += 1) {
      const now = text.slice(0, end);
      const grown = read(now);
      // Another text in between, and nothing is known of this one any more.
      read(`Something else. ${"x ".repeat(600)}\n\nb\n\nc\n\nd`);
      const whole = read(now);
      expect(grown).toEqual(whole);
      read(now);
    }
  }
});

it("does not read again what cannot change", () => {
  read(`${OPENING}One.\n\nTwo.\n\nThr`);
  const before = read(`${OPENING}One.\n\nTwo.\n\nThree`).tokens;
  const after = read(`${OPENING}One.\n\nTwo.\n\nThree, and more`).tokens;
  expect(after[0]).toBe(before[0]);
  expect(after.at(-1)).not.toBe(before.at(-1));
});
