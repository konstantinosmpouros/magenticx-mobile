/** Stands in for the platform's `shared/lib/utils`, which also holds the browser's cookies: only what the copied files ask for. */

/** `text` as a literal inside a RegExp. */
export const escapeRegExp = (text: string): string => text.replace(/[-[\]/{}()*+?.\\^$|]/g, "\\$&");

/** 1240 as "1.2K", a million as "1M". */
export const formatCompactTokens = (tokens: number): string => {
  if (tokens < 1000) return String(tokens);
  const [size, unit] = tokens < 999_500 ? [tokens / 1000, "K"] : [tokens / 1_000_000, "M"];
  return `${Number(size.toFixed(size < 10 ? 1 : 0))}${unit}`;
};
