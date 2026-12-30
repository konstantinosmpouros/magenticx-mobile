/** The stretches of work of an answer, as the platform cuts them, and what the line of each says. */
import {
  stretchMs,
  workedMs,
  workStretches,
  workTitle,
  type RunTimeline,
  type TimelineBlock,
  type WorkTitle,
} from "@/core";

import type { ServerOf, ThinkingBlock } from "./steps";

/** Steps with nothing between them that is for the person to see. */
export type Stretch = {
  kind: "stretch";
  id: string;
  /** All of them, as one. */
  block: ThinkingBlock;
  title: WorkTitle;
  /** The blocks they came in. */
  ids: string[];
};
type Around = { timing?: RunTimeline["timing"]; serverOf: ServerOf };

type Piece = Stretch | Exclude<TimelineBlock, ThinkingBlock>;

/** An answer as it is read: what stands in it, and its stretches of work, in their order. */
export function piecesOf(blocks: TimelineBlock[], { timing, serverOf }: Around): Piece[] {
  // Questions that wait have a card of their own in the app: they need no place here.
  return workStretches(blocks, true).flatMap((part): Piece[] => {
    const parts = ("work" in part ? part.work : [part.shown]).map((index) => blocks[index]);
    const steps = parts.filter((block) => block.kind === "thinking");
    if (steps.length === 0) return parts.filter((block) => block.kind !== "thinking");
    const block: ThinkingBlock = {
      ...steps[0],
      items: steps.flatMap(({ items }) => items),
      endedAt: steps.at(-1)?.endedAt,
    };
    const ms = stretchMs(steps.map((step) => workedMs(step, timing)));
    const title = workTitle(block.items, ms, serverOf);
    return [{ kind: "stretch", id: block.id, block, title, ids: steps.map(({ id }) => id) }];
  });
}

/** The stretch a block is in. */
export const stretchAt = (
  blocks: TimelineBlock[],
  id: string,
  around: Around,
): Stretch | undefined =>
  piecesOf(blocks, around).find(
    (piece): piece is Stretch => piece.kind === "stretch" && piece.ids.includes(id),
  );

/** Its line, in one: "Worked for 9s · 3 file reads, 1 web search". */
export const lineOf = ({ label, detail }: WorkTitle): string =>
  detail ? `${label} · ${detail}` : label;
