/** Stands in for the platform's `shared/lib/utils`, which also holds the browser's cookies: only what the copied files ask for. */

/** `text` as a literal inside a RegExp. */
export const escapeRegExp = (text: string): string => text.replace(/[-[\]/{}()*+?.\\^$|]/g, "\\$&");

/** 1240 as "1.2K". */
export const formatCompactTokens = (tokens: number): string =>
  tokens < 1000 ? String(tokens) : `${(tokens / 1000).toFixed(tokens < 10_000 ? 1 : 0)}K`;
