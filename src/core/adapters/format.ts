/** Stands in for the platform's `shared/lib/i18n/format`: numbers and dates as the language on the screen writes them. */
import { i18n } from "./i18n";

export const formatNumber = (value: number): string =>
  new Intl.NumberFormat(i18n.language).format(value);

export const formatDate = (
  value: Date | string | number,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string => new Intl.DateTimeFormat(i18n.language, options).format(new Date(value));

export const formatDateTime = (
  value: Date | string | number,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" },
): string => formatDate(value, options);

const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"] as const;

/** A size in the largest unit it fills: "512 byte", "1.5 MB". */
export const formatBytes = (bytes: number): string => {
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return new Intl.NumberFormat(i18n.language, {
    ...{ style: "unit", unit: BYTE_UNITS[unit], unitDisplay: "short" },
    maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(value);
};
