/** Finding a conversation by its title, whatever the capitals and the accents, and putting it under its day. */
import type { ConversationSummary } from "@/shared/workspace";

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ς/g, "σ");

export type Day = "pinned" | "today" | "yesterday" | "week" | "older";
export type DaySection = { day: Day; data: ConversationSummary[] };

const DAYS: Day[] = ["pinned", "today", "yesterday", "week", "older"];

function dayOf({ pinned, at }: ConversationSummary, now: Date): Day {
  if (pinned) return "pinned";
  const midnight = (daysAgo: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo).getTime();
  if (at >= midnight(0)) return "today";
  if (at >= midnight(1)) return "yesterday";
  return at >= midnight(7) ? "week" : "older";
}

/** The conversations that match, by day. Days with none are left out. */
export function byDay(all: ConversationSummary[], query: string, now = new Date()): DaySection[] {
  const wanted = plain(query.trim());
  const found = all.filter(({ title }) => plain(title).includes(wanted));
  return DAYS.map((day) => ({
    day,
    data: found.filter((item) => dayOf(item, now) === day),
  })).filter(({ data }) => data.length > 0);
}
