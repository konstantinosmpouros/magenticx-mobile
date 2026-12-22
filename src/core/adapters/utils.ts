/** Stands in for the platform's `shared/lib/utils`, which also holds the browser's cookies: only what the copied files ask for. */

/** `text` as a literal inside a RegExp. */
export const escapeRegExp = (text: string): string => text.replace(/[-[\]/{}()*+?.\\^$|]/g, "\\$&");
