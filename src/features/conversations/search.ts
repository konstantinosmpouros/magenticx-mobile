/**
 * Finding a conversation by its title, whatever the capitals and the accents, and putting it
 * under its day. One asked on the side of another stands under that one.
 */
import { holds } from "@/shared/find";
import type { ConversationSummary } from "@/shared/workspace";

export type Day = "pinned" | "today" | "yesterday" | "week" | "older";
export type Line = {
  item: ConversationSummary;
  /** Under another: the line beside it goes on to the next one, or ends here. */
  under?: "more" | "last";
  /** The ones under it are shown, or folded away. Nothing when it has none. */
  open?: boolean;
  /** Also of the ones folded away in it: they have no other place to say it. */
  unread: boolean;
  running: boolean;
};
export type DaySection = { day: Day; data: Line[] };

const DAYS: Day[] = ["pinned", "today", "yesterday", "week", "older"];

function dayOf({ pinned, at }: ConversationSummary, now: Date): Day {
  if (pinned) return "pinned";
  const midnight = (daysAgo: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo).getTime();
  if (at >= midnight(0)) return "today";
  if (at >= midnight(1)) return "yesterday";
  return at >= midnight(7) ? "week" : "older";
}

/** A conversation and the ones under it, the oldest first. */
function linesOf(item: ConversationSummary, under: ConversationSummary[], open?: boolean): Line[] {
  const { unread, running } = item;
  if (under.length === 0) return [{ item, unread, running }];
  if (open === false)
    return [
      {
        ...{ item, open },
        unread: unread || under.some((other) => other.unread),
        running: running || under.some((other) => other.running),
      },
    ];
  const sorted = [...under].sort((a, b) => a.began - b.began);
  return [
    { item, open, unread, running },
    ...sorted.map((other, index) => ({
      ...{ item: other, unread: other.unread, running: other.running },
      under: index === sorted.length - 1 ? ("last" as const) : ("more" as const),
    })),
  ];
}

/**
 * The conversations that match, by day. Days with none are left out. One whose own conversation
 * is not here, or does not match, stands by itself. A search folds nothing.
 */
export function byDay(
  all: ConversationSummary[],
  query: string,
  folded: string[] = [],
  now = new Date(),
): DaySection[] {
  const found = all.filter(({ title }) => holds(title, query));
  const here = new Set(found.map(({ id }) => id));
  const under = new Map<string, ConversationSummary[]>();
  const own: ConversationSummary[] = [];
  for (const item of found) {
    const { parentId } = item;
    if (parentId && here.has(parentId)) under.set(parentId, [...(under.get(parentId) ?? []), item]);
    else own.push(item);
  }
  const isOpen = (id: string) => (query.trim() ? undefined : !folded.includes(id));
  return DAYS.map((day) => ({
    day,
    data: own
      .filter((item) => dayOf(item, now) === day)
      .flatMap((item) => linesOf(item, under.get(item.id) ?? [], isOpen(item.id))),
  })).filter(({ data }) => data.length > 0);
}
