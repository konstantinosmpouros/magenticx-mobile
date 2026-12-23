/** What the text field takes above its place at rest: more lines, chosen files, a word on what went wrong. */
import { useFilesHeight } from "./DockFiles";
import { growthFor } from "./geometry";
import { useBar } from "./writing";

export function useDockGrowth(): number {
  const { open, text } = useBar();
  return useFilesHeight() + (open ? growthFor(text) : 0);
}
