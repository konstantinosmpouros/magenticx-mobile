/** Without what a file name cannot hold. */
export const safeName = (name: string): string =>
  name.replace(/[/\\:*?"<>|]/g, " ").trim() || "file";
