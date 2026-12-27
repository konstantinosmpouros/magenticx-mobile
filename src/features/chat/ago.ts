/** How long ago something was, in one word or two: the phone's own words for it are not in every engine. */
import type { TFunction } from "i18next";

const DAY_MS = 24 * 60 * 60 * 1000;

export function ago(at: number, t: TFunction, now = Date.now()): string {
  const days = Math.max(1, Math.floor((now - at) / DAY_MS));
  if (days < 30) return t("chat.ago.days", { count: days });
  // Twelve months of thirty days end before the year does.
  if (days < 365) return t("chat.ago.months", { count: Math.min(11, Math.floor(days / 30)) });
  return t("chat.ago.years", { count: Math.floor(days / 365) });
}
