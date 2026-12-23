/**
 * What a result nobody has seen before is, so that it can be drawn: a list, a
 * table, one thing, pictures or a text. No server's name is ever asked here.
 */
import {
  findRecordList,
  parseJsonResult,
  recordRow,
  type JsonRecord,
  type RecordList,
} from "@/core";

export type Shape =
  | { kind: "nothing" }
  | { kind: "wrong"; text: string }
  | { kind: "text"; text: string }
  | { kind: "pictures"; pictures: string[]; text: string }
  | { kind: "values"; values: unknown[] }
  | {
      kind: "table";
      columns: string[];
      rows: unknown[][];
      total: number | null;
      around: JsonRecord | null;
      name?: string;
    }
  | { kind: "list"; list: RecordList; name?: string }
  | { kind: "thing"; thing: JsonRecord };
/** `cut`: only its beginning arrived. */
export type Read = { shape: Shape; cut: boolean };

const SENTENCE = 90;

export const isRecord = (v: unknown): v is JsonRecord =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v);
export const isEmpty = (v: unknown): boolean =>
  v === null ||
  v === undefined ||
  v === "" ||
  (Array.isArray(v) && !v.length) ||
  (isRecord(v) && !Object.keys(v).length);
/** Neither a list nor a thing. */
export const isPlain = (v: unknown) => v === null || typeof v !== "object";

/** Envelopes say nothing of their own: `{data: {…}}`, `{jsonrpc, id, result}`, `{edges: [{node}]}`, JSON written inside a string. */
function open(value: unknown): unknown {
  for (let i = 0; i < 6; i += 1) {
    if (typeof value === "string") {
      const inner = parseJsonResult(value);
      if (!inner) return value;
      value = inner.value;
    } else if (Array.isArray(value)) {
      if (
        value.length === 1 &&
        isRecord(value[0]) &&
        value[0].type === "text" &&
        typeof value[0].text === "string"
      )
        value = value[0].text;
      else if (value.length && value.every((v) => isRecord(v) && isRecord(v.node)))
        value = value.map((v) => (v as { node: unknown }).node);
      else return value;
    } else if (isRecord(value)) {
      const own = Object.entries(value).filter(
        ([k, v]) =>
          !isEmpty(v) && !/^(jsonrpc|id|_meta|isError|success|ok|pageInfo|__typename)$/.test(k),
      );
      if (own.length !== 1) return value;
      const inner = own[0][1];
      if (isPlain(inner) && !(typeof inner === "string" && parseJsonResult(inner))) return value;
      value = inner;
    } else return value;
  }
  return value;
}

/** Said to have failed, inside an answer that arrived well. */
function wrongIn(value: unknown): string | null {
  if (!isRecord(value)) return null;
  const error = value.error ?? value.errors;
  const said = (e: unknown): string | null =>
    typeof e === "string"
      ? e
      : Array.isArray(e)
        ? said(e[0])
        : isRecord(e)
          ? said(e.message ?? e.detail ?? e.code)
          : null;
  if (!isEmpty(error)) return said(error);
  return value.success === false || value.ok === false ? said(value.message ?? value.reason) : null;
}

/** Names of a list that say nothing about what is in it. */
const GENERIC =
  /^(results?|items?|data|records?|rows|entries|nodes|values|list|response|content)$/i;
/** What the thing around a list calls it. */
const nameIn = (value: unknown, first: unknown): string | undefined =>
  isRecord(value)
    ? Object.keys(value).find(
        (k) =>
          Array.isArray(value[k]) && (value[k] as unknown[]).includes(first) && !GENERIC.test(k),
      )
    : undefined;

/** `{amount, currency}` is a price and `{name}` a name: said as one value. Marks for machines go. */
export function soften(record: JsonRecord): JsonRecord {
  return Object.fromEntries(
    Object.entries(record).flatMap(([key, value]) => {
      if (key === "object" || key === "__typename") return [];
      if (!isRecord(value)) return [[key, value]];
      const amount = value.amount ?? value.value;
      const unit = value.currency ?? value.currencyCode ?? value.currency_code ?? value.unit;
      if (Object.keys(value).length === 2 && isPlain(amount) && typeof unit === "string")
        return [[key, `${String(amount)} ${unit}`]];
      const own = Object.values(value);
      return [[key, own.length === 1 && isPlain(own[0]) ? own[0] : value]];
    }),
  );
}

/** Rows of short plain values with nothing to call them by: a table reads better than a list. */
function tableOf(value: unknown): Extract<Shape, { kind: "table" }> | null {
  if (isRecord(value)) {
    const columns = value.columns ?? value.fields ?? value.headers ?? value.header;
    const rows = value.rows ?? value.values ?? value.data;
    if (Array.isArray(columns) && Array.isArray(rows) && rows.length && rows.every(Array.isArray)) {
      const names = columns.map((c) =>
        isRecord(c) ? String(c.name ?? c.label ?? c.key ?? "") : String(c),
      );
      const rest = Object.fromEntries(
        Object.entries(value).filter(([, v]) => v !== columns && v !== rows && !isEmpty(v)),
      );
      return {
        kind: "table",
        columns: names,
        rows: rows as unknown[][],
        total: null,
        around: Object.keys(rest).length ? rest : null,
      };
    }
  }
  if (
    Array.isArray(value) &&
    value.length > 1 &&
    value.every((r) => Array.isArray(r) && r.every(isPlain)) &&
    (value[0] as unknown[]).length > 1
  ) {
    const [head, ...rows] = value as unknown[][];
    if (head.every((h) => typeof h === "string"))
      return { kind: "table", columns: head as string[], rows, total: null, around: null };
  }
  const list = findRecordList(value);
  if (!list || list.items.length < 2) return null;
  const columns = [...new Set(list.items.flatMap(Object.keys))];
  const flat = list.items.every((r) =>
    Object.values(r).every((v) => isPlain(v) && String(v ?? "").length <= 28),
  );
  const named =
    list.items.some((r) => recordRow(r, 0).href) ||
    columns.some((c) => /^(title|name|full_name|subject|description)$/.test(c));
  const numbers = columns.filter((c) =>
    list.items.every((r) => r[c] == null || typeof r[c] === "number"),
  ).length;
  if (!flat || columns.length < 2 || (named && numbers < 2)) return null;
  return {
    kind: "table",
    columns,
    rows: list.items.map((r) => columns.map((c) => r[c])),
    total: list.total,
    around: list.details,
    name: nameIn(value, list.items[0]),
  };
}

/** `{"AAPL": {…}, "MSFT": {…}}`: a list whose names are the keys. */
function keyedOf(value: unknown): RecordList | null {
  if (!isRecord(value)) return null;
  const all = Object.entries(value);
  if (all.length < 2 || !all.every(([, v]) => isRecord(v))) return null;
  const first = Object.keys(all[0][1] as JsonRecord);
  if (!all.every(([, v]) => first.filter((k) => k in (v as JsonRecord)).length >= first.length / 2))
    return null;
  return {
    items: all.map(([name, v]) => ({ name, ...(v as JsonRecord) })),
    total: null,
    details: null,
  };
}

const picturesIn = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.flatMap((v) => {
        if (!isRecord(v) || v.type !== "image") return [];
        const data = v.preview_base64 ?? v.data;
        return typeof data === "string"
          ? [`data:${String(v.mime_type ?? v.mimeType ?? "image/png")};base64,${data}`]
          : [];
      })
    : [];

export function shapeOfValue(value: unknown, cut = false): Shape {
  if (isEmpty(value)) return { kind: "nothing" };
  const pictures = picturesIn(value);
  if (pictures.length)
    return {
      kind: "pictures",
      pictures,
      text: (value as JsonRecord[])
        .filter((v) => v.type === "text")
        .map((v) => String(v.text))
        .join("\n\n"),
    };
  const wrong = wrongIn(value);
  if (wrong) return { kind: "wrong", text: wrong };
  const inner = open(value);
  if (isEmpty(inner)) return { kind: "nothing" };
  if (typeof inner === "string") return { kind: "text", text: inner };
  if (isPlain(inner)) return { kind: "values", values: [inner] };
  const table = tableOf(inner);
  if (table) return table;
  const list = findRecordList(inner, cut);
  if (
    list &&
    (Array.isArray(inner) || list.items.length > 1 || Object.keys(list.details ?? {}).length < 5)
  )
    return { kind: "list", list, name: list.details ? nameIn(inner, list.items[0]) : undefined };
  if (Array.isArray(inner)) return { kind: "values", values: inner };
  const keyed = keyedOf(inner);
  if (keyed) return tableOf(keyed.items) ?? { kind: "list", list: keyed };
  // Only empty lists and a count: it looked, and there was nothing.
  if (
    isRecord(inner) &&
    Object.values(inner).some((v) => Array.isArray(v)) &&
    Object.values(inner).every((v) => isEmpty(v) || v === 0 || typeof v === "boolean")
  )
    return { kind: "nothing" };
  return { kind: "thing", thing: inner as JsonRecord };
}

/** `null`, `42`, `"done"`: a value by itself. */
function bareOf(text: string): unknown {
  if (!/^\s*(null|true|false|-?\d[\d.eE+-]*|"[^]*")\s*$/.test(text)) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
/** Cut inside its very first text, before anything was whole: what did arrive still counts. */
function closeCut(text: string): unknown {
  if (!/^\s*[[{]\s*["[{]/.test(text)) return null;
  const owed: string[] = [];
  let inText = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (inText) {
      if (c === "\\") i += 1;
      else if (c === '"') inText = false;
    } else if (c === '"') inText = true;
    else if (c === "{" || c === "[") owed.unshift(c === "{" ? "}" : "]");
    else if (c === "}" || c === "]") owed.shift();
  }
  try {
    return JSON.parse(`${text.replace(/\\$/, "")}${inText ? '"' : ""}${owed.join("")}`);
  } catch {
    return null;
  }
}

export function shapeOf(text: string, wasCut = false): Read {
  if (!text.trim()) return { shape: { kind: "nothing" }, cut: false };
  const json = parseJsonResult(text);
  if (!json) {
    const bare = bareOf(text);
    if (bare !== undefined) return { shape: shapeOfValue(bare), cut: wasCut };
    const closed = closeCut(text);
    return closed
      ? { shape: shapeOfValue(closed, true), cut: true }
      : { shape: { kind: "text", text }, cut: wasCut };
  }
  const cut = json.repaired || wasCut;
  return { shape: shapeOfValue(json.value, cut), cut };
}

/** One short sentence: then there is nothing more to it than a line can say. */
export const sentenceOf = ({ shape }: Read): string | null => {
  const text = shape.kind === "text" ? shape.text.trim() : "";
  return text && text.length <= SENTENCE && !text.includes("\n") ? text : null;
};
