/** The sources of an answer: the marks an agent leaves in its text, and the pages they stand for. */
import {
  citationHostname,
  markerIds,
  replaceCitationMarkers,
  type CitationSourceMap,
  type RunTimeline,
} from "@/core";
import { SOURCE } from "@/shared/ui/markdown";

/** The marks as links that name the site. A mark of a page nobody knows goes away. */
export const cited = (text: string, registry: CitationSourceMap): string =>
  replaceCitationMarkers(text, (ids) => {
    const known = ids.filter((id) => registry.has(id));
    const [site] = known.map((id) => citationHostname(registry.get(id)?.url ?? ""));
    if (!site) return "";
    const more = known.length > 1 ? `\u00a0+${known.length - 1}` : "";
    return ` [${site}${more}](${SOURCE}${known.join(",")})`;
  });

/** What an answer's text points at. A text that changed is a new timeline. */
const read = new WeakMap<RunTimeline, string[]>();
export function idsIn(timeline: RunTimeline): string[] {
  const known = read.get(timeline);
  if (known) return known;
  const ids = markerIds(
    timeline.blocks.map((block) => (block.kind === "content" ? block.text : null)),
  );
  read.set(timeline, ids);
  return ids;
}
