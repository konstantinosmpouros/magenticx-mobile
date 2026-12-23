import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import { startI18n } from "@/shared/i18n";
import { DrawPicture, Markdown } from "@/shared/ui/markdown";
import { partsOf, piecesOf } from "@/shared/ui/markdown/code";
import { readMath } from "@/shared/ui/markdown/math";

const mockCopy = jest.fn(async (_text: string) => true);
jest.mock("expo-clipboard", () => ({ setStringAsync: (text: string) => mockCopy(text) }));
beforeAll(startI18n);
beforeEach(() => mockCopy.mockClear());

it("opens web links only: an answer cannot reach into the phone", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  await render(
    <Markdown text={"[site](https://example.com) and [call](tel:112) and [js](javascript:x)"} />,
  );
  for (const name of ["site", "call", "js"]) await fireEvent.press(screen.getByText(name));
  expect(open.mock.calls).toEqual([["https://example.com"]]);
});

it("shows markup in an answer as text", async () => {
  await render(
    <Markdown
      text={"Hi <b onclick='x()'>there</b>\n\n- one\n- **two**\n\n| a | b |\n| - | - |\n| 1 | 2 |"}
    />,
  );
  expect(screen.getByText(/<b onclick='x\(\)'>/)).toBeTruthy();
  for (const text of ["one", "two", "a", "2"]) expect(screen.getByText(text)).toBeTruthy();
});

it("copies a code word, a block and a table as they are, whatever is shown of them", async () => {
  const path = "/conversation/output/test_sample_metrics.csv";
  const code = Array.from({ length: 30 }, (_, line) => `line ${line}`).join("\n");
  await render(
    <Markdown
      text={`In \`${path}\`\n\n\`\`\`py\n${code}\n\`\`\`\n\n| a | \`b\` |\n| - | - |\n| 1 | **2** |`}
    />,
  );
  await fireEvent.press(screen.getAllByLabelText(path)[0]);
  for (const button of screen.getAllByLabelText("Copy")) await fireEvent.press(button);
  expect(mockCopy.mock.calls.flat()).toEqual([path, code, "a\tb\n1\t2"]);

  expect(screen.queryByText(/line 29/)).toBeNull();
  await fireEvent.press(screen.getByText("Show all 30 lines"));
  expect(screen.getByText(/line 29/)).toBeTruthy();
});

it("breaks a long code word without losing a letter", () => {
  for (const word of [
    "get_me",
    "/a/b",
    "cd /conversation/output && python -m unittest",
    "x".repeat(70),
  ])
    expect(piecesOf(word).join("")).toBe(word);
  expect(piecesOf("search_repositories")).toHaveLength(1);
});

it("tells what is said beside the code from the code", () => {
  const quiet = (code: string, language: string) =>
    partsOf(code, language).flatMap(({ text, tone }) => (tone === "quiet" ? [text] : []));
  expect(quiet('a = "#no"  # yes\n# too', "python")).toEqual(["# yes", "# too"]);
  expect(quiet('f("http://x.y") // yes', "ts")).toEqual(["// yes"]);
  expect(partsOf("- a\n+ b", "diff").map(({ tone }) => tone)).toEqual(["gone", "added"]);
});

it("writes mathematics in plain letters and leaves money alone", async () => {
  expect(readMath(String.raw`x^2 + \frac{a+b}{2} \le \sqrt{n}`)).toBe("x² + (a+b)/2 ≤ √n");
  expect(readMath(String.raw`\frac{1}{\frac{a}{b}}`)).toBe("1/(a/b)");
  await render(<Markdown text={"It costs $5 or $10 for \\(n_1\\)."} />);
  expect(screen.getByText(/costs \$5 or \$10 for/)).toBeTruthy();
  expect(screen.getByText("n₁")).toBeTruthy();
});

it("shows tasks, notes and the web's marks as what they mean", async () => {
  await render(
    <Markdown
      text={"- [x] one\n- [ ] two\n\n> [!TIP]\n> Look here\n\na &amp; b<br>c <!-- no -->"}
    />,
  );
  expect(screen.getByLabelText("Done")).toBeTruthy();
  expect(screen.getByLabelText("Not done")).toBeTruthy();
  expect(screen.getByText("Tip")).toBeTruthy();
  expect(screen.queryByText(/TIP|&amp;|<br>|no -->/)).toBeNull();
  expect(screen.getByText(/a & b c/)).toBeTruthy();
});

it("never loads a picture of another site by itself", async () => {
  const text = "Look ![A cat](https://example.com/cat.png)";
  const { rerender } = await render(<Markdown text={text} />);
  expect(screen.getByText("A cat").props.accessibilityRole).toBe("link");
  const draw = jest.fn(() => null);
  await rerender(
    <DrawPicture value={draw}>
      <Markdown text={text} />
    </DrawPicture>,
  );
  expect(draw).toHaveBeenCalledWith({ url: "https://example.com/cat.png", about: "A cat" });
});

it("does not draw an earlier block or item again while the answer goes on", async () => {
  const draw = jest.fn((_: { url: string }) => null);
  const drawn = () => draw.mock.calls.map(([{ url }]) => url.slice(-5, -4));
  const show = (text: string) => (
    <DrawPicture value={draw}>
      <Markdown text={text} />
    </DrawPicture>
  );
  const start = "![a](https://x.io/a.png)\n\n- ![b](https://x.io/b.png)\n- one";
  const { rerender } = await render(show(start));
  expect(drawn()).toEqual(["a", "b"]);
  await rerender(show(`${start} more\n- two`));
  await rerender(show(`${start} more\n- two\n\nThe end`));
  expect(screen.getByText("one more")).toBeTruthy();
  expect(screen.getByText("The end")).toBeTruthy();
  expect(drawn().filter((name) => name === "a")).toHaveLength(1);
  expect(drawn().filter((name) => name === "b")).toHaveLength(1);
});

it("finds the address of a link that comes later in the answer", async () => {
  const text = "- See [the site][1]\n\n";
  const { rerender } = await render(<Markdown text={text} />);
  expect(screen.queryByRole("link")).toBeNull();
  await rerender(<Markdown text={`${text}[1]: https://example.com`} />);
  expect(screen.getByRole("link")).toHaveTextContent("the site");
});
