/** What the text field takes above its place at rest: more lines, chosen files, a word on what went wrong, what stands over it. */
import { useFilesHeight } from "./DockFiles";
import { useDockStore } from "./dockStore";
import { growthFor } from "./geometry";
import { useBar } from "./writing";

/** Between the bar, or its files, and what stands over them. */
export const ABOVE_GAP = 14;

export function useDockGrowth(): number {
  const above = useDockStore(({ config }) => config?.above?.height ?? 0);
  const { open, text } = useBar();
  return useFilesHeight() + (open ? growthFor(text) : 0) + (above > 0 ? above + ABOVE_GAP : 0);
}
