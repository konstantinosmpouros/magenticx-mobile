/** Stands in for the platform's `shared/lib/i18n/format`: numbers and dates as the language on the screen writes them. */
import { i18n } from "./i18n";

export const formatNumber = (value: number): string =>
  new Intl.NumberFormat(i18n.language).format(value);

export const formatDate = (
  value: Date | string | number,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string => new Intl.DateTimeFormat(i18n.language, options).format(new Date(value));
