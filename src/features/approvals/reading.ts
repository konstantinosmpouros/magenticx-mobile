/** How much of a long value stands in the request itself, and how the whole of it is cut into rows for its own page. */
import type { ApprovalField } from "@/core";

/** Past either, a value shows its beginning, and the rest has a page of its own. */
const LONG_LINES = 24;
const LONG_CHARS = 1500;
const FIRST_LINES = 10;
const FIRST_CHARS = 600;
/** One line can be a whole packed file: drawn as one text it would hold the phone still. */
const ROW_CHARS = 1000;

/** Without the break that only ends the last line. */
const linesOf = (text: string): string[] => text.replace(/\r?\n$/, "").split(/\r?\n/);

/** The beginning of a long value and how many lines all of it has, or null for one that is shown whole. */
export function beginningOf(field: ApprovalField): { text: string; lines: number } | null {
  // A command is read whole before a yes, however long it is.
  if (field.kind === "code" && field.full) return null;
  const lines = linesOf(field.value);
  if (lines.length <= LONG_LINES && field.value.length <= LONG_CHARS) return null;
  const text = lines.slice(0, FIRST_LINES).join("\n");
  return {
    text: text.length > FIRST_CHARS ? `${text.slice(0, FIRST_CHARS).trimEnd()}…` : text,
    lines: lines.length,
  };
}

/** A row of the page. Only the first piece of a line has its number. */
export type ReadRow = { key: string; text: string; number?: number };

export function rowsOf(text: string): ReadRow[] {
  return linesOf(text).flatMap((line, index) => {
    const number = index + 1;
    if (line.length <= ROW_CHARS) return [{ key: `${number}`, text: line, number }];
    const letters = Array.from(line);
    return Array.from({ length: Math.ceil(letters.length / ROW_CHARS) }, (_, piece) => ({
      key: `${number}.${piece}`,
      text: letters.slice(piece * ROW_CHARS, (piece + 1) * ROW_CHARS).join(""),
      number: piece === 0 ? number : undefined,
    }));
  });
}
