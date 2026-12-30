/** The list of conversations, as plain rows: what comes in, what leaves, and where each one stands. */
import type { ConversationSummary as Row } from "./types";

/** How many the platform tells of at a time. */
export const PAGE = 50;

export const sameRow = (before: Row, now: Row): boolean =>
  (Object.keys(now) as (keyof Row)[]).every((key) => before[key] === now[key]);
const byTime = (rows: Row[]): Row[] => [...rows].sort((a, b) => b.at - a.at);
/** The ones a part of the list is counted by. Those under another come with it, on top. */
const counted = (rows: Row[]) => rows.filter(({ pinned, parentId }) => !pinned && !parentId);
/** The first part of the list is whole: there may be more after it. */
export const isFull = (first: Row[]): boolean => counted(first).length === PAGE;

/** The rows brought before that come after this first part. One that belongs in it and is not there is gone. */
export function olderThan(first: Row[], before: Row[]): Row[] {
  if (!isFull(first)) return [];
  const here = new Set(first.map(({ id }) => id));
  const known = new Set(before.map(({ id }) => id));
  const last = Math.min(...counted(first).map(({ at }) => at));
  const older = new Set(
    counted(before)
      .filter(({ id, at }) => at <= last && !here.has(id))
      .map(({ id }) => id),
  );
  // One under another stays and goes with it. It also stays while the other was never brought.
  const stays = ({ id, parentId }: Row) =>
    parentId
      ? !here.has(id) && !here.has(parentId) && (older.has(parentId) || !known.has(parentId))
      : older.has(id);
  return before.filter(stays);
}

/**
 * The list after its first part was read again. `asked` is the list as it was when the question
 * left: a row that changed, came or left here since then is newer than the answer.
 */
export function afterReading(first: Row[], now: Row[], asked: Row[]): Row[] {
  const before = new Map(asked.map((row) => [row.id, row]));
  const here = new Map(now.map((row) => [row.id, row]));
  const isNews = (row: Row) => before.get(row.id) !== row;
  const read = first.flatMap((row) => {
    const mine = here.get(row.id);
    if (!mine) return before.has(row.id) ? [] : [row];
    return isNews(mine) ? [mine] : [row];
  });
  const older = olderThan(first, now);
  const placed = new Set([...first, ...older].map(({ id }) => id));
  return byTime([...read, ...now.filter((row) => isNews(row) && !placed.has(row.id)), ...older]);
}

/**
 * The list with a row as it now is, in its place. What is said under another conversation brings
 * that one up with it. Nothing: it stands under one that is not here, so the list has to be read.
 */
export function withRow(rows: Row[], row: Row, more: boolean): Row[] | null {
  const known = rows.some(({ id }) => id === row.id);
  if (!known && row.parentId && !rows.some(({ id }) => id === row.parentId)) return null;
  const last = Math.min(...counted(rows).map(({ at }) => at));
  // It comes with the part of the list it is on.
  if (!known && !row.parentId && !row.pinned && more && row.at < last) return rows;
  return byTime(
    (known ? rows : [row, ...rows]).map((other) => {
      if (other.id === row.id) return row;
      return other.id === row.parentId && other.at < row.at ? { ...other, at: row.at } : other;
    }),
  );
}

/** Without a conversation, and those under it. */
export const withoutRow = (rows: Row[], gone: string): Row[] =>
  rows.filter(({ id, parentId }) => id !== gone && parentId !== gone);
