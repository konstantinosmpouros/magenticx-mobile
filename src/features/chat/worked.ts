/**
 * What of an answer is folded away, and what its line says.
 *
 * Everything the agent wrote stays in view, and so do its sub-agents and everything they sent it.
 * Only its thoughts and its tools fold. Each stretch of them between two of those is one line,
 * "Worked for 9s · Read 3 files, searched the web".
 *
 * The platform is getting the same rule. Once it has it, this one goes (`TODO`).
 */
import type { TFunction } from "i18next";

import {
  finalCoTTitle,
  formatWorkedDuration,
  stepDone,
  type RunTimeline,
  type ThinkingBlockItem,
  type TimelineBlock,
} from "@/core";

import type { ServerOf, ThinkingBlock } from "./steps";

/** Steps with nothing between them that is for the person to see. */
export type Stretch = {
  kind: "stretch";
  id: string;
  /** All of them, as one. */
  block: ThinkingBlock;
  /** The blocks they came in. */
  ids: string[];
};
type Piece = Stretch | Exclude<TimelineBlock, ThinkingBlock>;

/** An answer as it is read: what stands in it, and its stretches of work, in their order. */
export function piecesOf(blocks: TimelineBlock[]): Piece[] {
  const pieces: Piece[] = [];
  for (const block of blocks) {
    const last = pieces.at(-1);
    if (block.kind !== "thinking") pieces.push(block);
    else if (last?.kind !== "stretch")
      pieces.push({ kind: "stretch", id: block.id, block, ids: [block.id] });
    else {
      const items = [...last.block.items, ...block.items];
      last.block = { ...last.block, items, endedAt: block.endedAt };
      last.ids.push(block.id);
    }
  }
  return pieces;
}

/** The stretch a block is in. */
export const stretchAt = (blocks: TimelineBlock[], id: string): Stretch | undefined =>
  piecesOf(blocks).find(
    (piece): piece is Stretch => piece.kind === "stretch" && piece.ids.includes(id),
  );

const ASKED = (item: ThinkingBlockItem) =>
  item.kind === "hitl" || (item.kind === "tool" && item.approval !== undefined);
/** Whether the person was asked for something in it. */
const hasAsked = (block: TimelineBlock): boolean =>
  block.kind === "thinking"
    ? block.items.some(ASKED)
    : block.kind === "subagent" && block.blocks.some((inner) => hasAsked(inner as TimelineBlock));

/**
 * How long it took, step by step, leaving out what lies before a step the person was asked for: a
 * step that was agreed to begins only then. With the wait goes the second its call was written in.
 */
function stepTime({ items, startedAt, endedAt }: ThinkingBlock): number {
  let ms = 0;
  let at = startedAt ?? 0;
  let waited = false;
  const workedTo = (to: number | undefined) => {
    if (waited || to === undefined || to <= at) return;
    ms += to - at;
    at = to;
  };
  for (const item of items) {
    if (item.kind === "hitl") waited = true;
    if (item.kind !== "tool") continue;
    if (item.startedAt !== undefined && (waited || ASKED(item))) {
      at = Math.max(at, item.startedAt);
      waited = false;
    }
    workedTo(item.endedAt);
  }
  workedTo(endedAt);
  return ms;
}

/** How long it took, without the time it waited for the person. */
function timeOf({ block, ids }: Stretch, { blocks, timing }: RunTimeline): number | null {
  const { startedAt, endedAt } = block;
  if (startedAt === undefined || endedAt === undefined) return null;
  const took = Math.max(0, endedAt - startedAt);
  const asked = blocks.filter(hasAsked).map(({ id }) => id);
  const here = asked.filter((id) => ids.includes(id));
  if (here.length === 0) return took;
  // Only the sum of the waits is known. It is this one's when the person was asked nowhere else.
  if (here.length < asked.length || timing?.waitingSince != null) return stepTime(block);
  return Math.max(0, took - (timing?.waitMs ?? 0));
}

type Around = { t: TFunction; serverOf: ServerOf };

/** Not the upper case of the language: in Greek it drops the accent. */
const raised = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** What was done in it, counted. */
function doneIn({ items }: ThinkingBlock, { t, serverOf }: Around): string | null {
  const [only, ...more] = items.filter(stepDone);
  // One command is counted too: what it was for says nothing without its step ("Average of 18 and 21").
  if (only?.name === "execute" && more.length === 0)
    return raised(t("workSummary.run", { ns: "chat", count: 1 }));
  return finalCoTTitle(items, serverOf);
}

/** Its line. One of nothing but thoughts says how long it thought. */
export function stretchTitle(
  stretch: Stretch,
  timeline: RunTimeline,
  around: Around,
): { title: string; did: string | null } {
  const { t } = around;
  const ms = timeOf(stretch, timeline);
  if (stretch.block.items.every(({ kind }) => kind === "thought")) {
    const time = ms === null || ms < 1000 ? null : formatWorkedDuration(ms);
    return { title: time ? t("steps.thoughtFor", { time }) : t("steps.title"), did: null };
  }
  const title =
    ms === null
      ? t("worked.worked", { ns: "chat" })
      : `${t("worked.workedFor", { ns: "chat" })} ${formatWorkedDuration(ms)}`;
  return { title, did: doneIn(stretch.block, around) };
}
