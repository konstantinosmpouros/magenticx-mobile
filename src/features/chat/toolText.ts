/** A tool call in words a person can read, from its technical name and arguments. */

/** `read_file` → `Read file`. */
export function toolTitle(name: string): string {
  const words = name.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** What the call is about: its first short text argument. Empty while the arguments are still arriving. */
export function toolSubject(argsText: string): string {
  try {
    const args: unknown = JSON.parse(argsText);
    if (typeof args !== "object" || args === null) return "";
    const subject = Object.values(args).find((value) => typeof value === "string" && value !== "");
    return typeof subject === "string" ? subject : "";
  } catch {
    return "";
  }
}
