/** Finding a conversation by its title, whatever the capitals and the accents. */
import type { ConversationSummary, Day } from "@/shared/workspace";

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ς/g, "σ");

export type DaySection = { day: Day; data: ConversationSummary[] };

const DAYS: Day[] = ["today", "yesterday", "week"];

/** The conversations that match, by day. Days with none are left out. */
export function byDay(all: ConversationSummary[], query: string): DaySection[] {
  const wanted = plain(query.trim());
  const found = all.filter(({ title }) => plain(title).includes(wanted));
  return DAYS.map((day) => ({ day, data: found.filter((item) => item.day === day) })).filter(
    ({ data }) => data.length > 0,
  );
}
