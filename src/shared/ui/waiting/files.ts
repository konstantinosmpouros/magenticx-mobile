/** The files a request carries with what is in them, to be opened one by one. The request itself only says how many. */
import { asToolArgs, humaniseName } from "@/core";

export type RequestFile = { name: string; text: string; lines: number };

const NAMES = ["path", "file_path", "filename", "name", "title"];
const TEXTS = ["content", "text", "contents"];
/** A packed file (base64): nobody can read it, so it does not open. */
const PACKED = /^[A-Za-z0-9+/_=\s-]{200,}$/;

const textIn = (item: unknown, keys: string[]): string | undefined =>
  keys
    .map((key) => asToolArgs(item)?.[key])
    .find((value): value is string => typeof value === "string");

function filesOf(list: unknown): RequestFile[] {
  if (!Array.isArray(list)) return [];
  const files = list.flatMap((item) => {
    const name = textIn(item, NAMES);
    const text = textIn(item, TEXTS);
    if (!name || text === undefined || (PACKED.test(text) && !text.includes(" "))) return [];
    return [{ name, text, lines: text ? text.replace(/\n$/, "").split("\n").length : 0 }];
  });
  // Some would be missing from the list, and it would look whole.
  return files.length === list.length ? files : [];
}

/** By the name their row has on the screen. */
export function filesByLabel(args: unknown): Map<string, RequestFile[]> {
  const entries = Object.entries(asToolArgs(args) ?? {});
  return new Map(entries.map(([key, list]) => [humaniseName(key), filesOf(list)]));
}
