/** Values of a result as a person writes them. */
import { useTranslation } from "react-i18next";

import { formatDate, formatNumber, humaniseName } from "@/core";
import { isWeb } from "@/shared/ui/markdown";

import { isEmpty, isPlain, isRecord, soften } from "../../shape";

/** Names of what only a machine needs. */
export const MACHINE =
  /(^|[_-])(id|ids|uuid|guid|sha|hash|etag|cursor|token|gid)$|[a-z]I[dD]$|(^|_)(node_id|object|__typename|self)$|_url$|^(url|href|link|self|request_id)$/;
/** Numbers that count nothing. */
const NAME_IN_DIGITS = /year|(^|_)id$|port|code|phone|zip/i;
const DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/;
const BRIEF = 60;

export const isAddress = (value: unknown): value is string =>
  typeof value === "string" && isWeb(value) && !/\s/.test(value);

export function useSay() {
  const { t } = useTranslation();
  return (value: unknown, name = ""): string => {
    if (typeof value === "boolean") return t(value ? "results.yes" : "results.no");
    if (typeof value === "number")
      return NAME_IN_DIGITS.test(name) ? String(value) : formatNumber(value);
    const text = String(value ?? "");
    if (!DATE.test(text) || Number.isNaN(Date.parse(text))) return text;
    return formatDate(
      text,
      text.includes("T") ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" },
    );
  };
}

/** What stands behind a line, in a few words. */
export function useBrief() {
  const { t } = useTranslation();
  return (value: unknown): string => {
    if (Array.isArray(value)) return t("results.items", { count: value.length });
    if (!isRecord(value)) return "";
    const own = Object.entries(soften(value)).filter(
      ([name, inside]) => isPlain(inside) && !isEmpty(inside) && !MACHINE.test(name),
    );
    const words = own.flatMap(([, inside]) =>
      typeof inside === "string" && !DATE.test(inside) && !isAddress(inside) ? [inside] : [],
    );
    const numbers = own.flatMap(([name, inside]) =>
      typeof inside === "number" ? [`${humaniseName(name)} ${formatNumber(inside)}`] : [],
    );
    const said = (words.length ? words.slice(0, 3) : numbers.slice(0, 2)).join(", ");
    if (!said) return t("results.fields", { count: Object.keys(value).length });
    return said.length > BRIEF ? `${said.slice(0, BRIEF - 1)}…` : said;
  };
}
