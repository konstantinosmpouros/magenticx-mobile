/**
 * What of an answer is folded away, and what its line says.
 *
 * Everything the agent wrote stays in view, and so does everything other agents sent it. Only its
 * work folds: its thoughts, its tools and the sub-agents it started. Each stretch of work between
 * two of those is one line, "Worked for 9s · Read 3 files, searched the web".
 *
 * The platform is getting the same rule. Once it has it, this one goes (`TODO`).
 */
import type { TFunction } from "i18next";

import {
  finalCoTTitle,
  formatWorkedDuration,
  stepDone,
  type AsyncTask,
  type RunTimeline,
  type ThinkingBlockItem,
  type TimelineBlock,
} from "@/core";

import type { ServerOf, ThinkingBlock } from "./steps";

type Of<K extends TimelineBlock["kind"]> = Extract<TimelineBlock, { kind: K }>;
type WorkBlock = Of<"thinking" | "subagent" | "task_ref">;

/** Work with nothing between it that is for the person to read. Steps that follow each other are one. */
export type Stretch = {
  kind: "stretch";
  id: string;
  blocks: WorkBlock[];
  /** All the blocks it was made of. */
  ids: string[];
};

const isWork = (block: TimelineBlock): block is WorkBlock =>
  block.kind === "thinking" || block.kind === "subagent" || block.kind === "task_ref";

const joined = (first: ThinkingBlock, next: ThinkingBlock): ThinkingBlock => ({
  ...first,
  items: [...first.items, ...next.items],
  endedAt: next.endedAt,
});

/** An answer as it is read: what stands in it, and its stretches of work, in their order. */
export function piecesOf(blocks: TimelineBlock[]): (Stretch | Exclude<TimelineBlock, WorkBlock>)[] {
  const pieces: ReturnType<typeof piecesOf> = [];
  for (const block of blocks) {
    if (!isWork(block)) {
      pieces.push(block);
      continue;
    }
    const open = pieces.at(-1);
    if (open?.kind !== "stretch") {
      pieces.push({ kind: "stretch", id: block.id, blocks: [block], ids: [block.id] });
      continue;
    }
    const last = open.blocks.at(-1);
    if (block.kind === "thinking" && last?.kind === "thinking")
      open.blocks.splice(-1, 1, joined(last, block));
    else open.blocks.push(block);
    open.ids.push(block.id);
  }
  return pieces;
}

/** The stretch a block is in. */
export const stretchAt = (blocks: TimelineBlock[], id: string): Stretch | undefined =>
  piecesOf(blocks).find(
    (piece): piece is Stretch => piece.kind === "stretch" && piece.ids.includes(id),
  );

/** How long the slowest of the sub-agents worked that a stretch sent to the background. */
export function longestTask(
  { blocks }: Stretch,
  tasks: Record<string, AsyncTask> | undefined,
): number | null {
  const times = blocks.flatMap((block) => {
    const task = block.kind === "task_ref" && block.action !== "update" && tasks?.[block.taskId];
    return task && task.startedAt !== null && task.settledAt !== null
      ? [task.settledAt - task.startedAt]
      : [];
  });
  return times.length > 0 ? Math.max(...times) : null;
}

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
function stepTime(blocks: WorkBlock[]): number | null {
  let ms = 0;
  let at: number | undefined;
  let waited = false;
  const worked = (from: number | undefined, to: number | undefined, asked = false) => {
    if (from !== undefined && (at === undefined || asked || waited)) at = Math.max(at ?? 0, from);
    if (from !== undefined) waited = false;
    if (waited || at === undefined || to === undefined || to <= at) return;
    ms += to - at;
    at = to;
  };
  for (const block of blocks) {
    if (block.kind === "task_ref") continue;
    if (block.kind === "thinking") {
      at ??= block.startedAt;
      for (const item of block.items) {
        if (item.kind === "hitl") waited = true;
        if (item.kind === "tool") worked(item.startedAt, item.endedAt, ASKED(item));
      }
      worked(undefined, block.endedAt);
    } else worked(block.startedAt, block.endedAt);
  }
  return at === undefined ? null : ms;
}

/** How long it took, without the time it waited for the person. */
function ownTime({ blocks, ids }: Stretch, { blocks: all, timing }: RunTimeline): number | null {
  const timed = blocks.filter((block) => block.kind !== "task_ref");
  const starts = timed.flatMap(({ startedAt }) => startedAt ?? []);
  const ends = timed.flatMap(({ endedAt }) => endedAt ?? []);
  if (starts.length === 0 || ends.length === 0) return null;
  const from = all.findIndex(({ id }) => id === ids[0]);
  const to = all.findIndex(({ id }) => id === ids.at(-1));
  const asked = all.flatMap((block, index) => (hasAsked(block) ? [index] : []));
  const here = asked.filter((index) => index >= from && index <= to);
  // Only the sum of the waits is known. It is this one's when the person was asked nowhere else.
  if (here.length > 0 && (here.length < asked.length || timing?.waitingSince != null))
    return stepTime(timed);
  const waits = here.length > 0 ? (timing?.waitMs ?? 0) : 0;
  return Math.max(0, Math.max(...ends) - Math.min(...starts) - waits);
}

type Around = { t: TFunction; serverOf: ServerOf };

/** Not the upper case of the language: in Greek it drops the accent. */
const raised = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** What was done in it, counted. A sub-agent counts once, whether its call or its card is there. */
function doneIn({ blocks }: Stretch, { t, serverOf }: Around): string | null {
  const started = blocks.flatMap((block): ThinkingBlockItem[] =>
    block.kind === "subagent" || (block.kind === "task_ref" && block.action !== "update")
      ? [
          {
            ...{ kind: "delegation", id: block.id, taskId: block.taskId },
            type: block.kind === "subagent" ? block.type : block.name,
          },
        ]
      : [],
  );
  const steps = blocks.flatMap((block) => (block.kind === "thinking" ? block.items : []));
  const called = (item: ThinkingBlockItem) =>
    item.kind === "delegation" ||
    (item.kind === "tool" && (item.name === "start_async_task" || item.name === "task"));
  const others = started.length > 0 ? steps.filter((item) => !called(item)) : steps;
  const done = others.filter(stepDone);
  // One command is counted too: what it was for says nothing without its step ("Average of 18 and 21").
  const [only] = done;
  if (started.length === 0 && done.length === 1 && only.name === "execute")
    return raised(t("workSummary.run", { ns: "chat", count: 1 }));
  return finalCoTTitle([...others, ...started], serverOf);
}

/** Its line. One of nothing but thoughts says how long it thought. */
export function stretchTitle(
  stretch: Stretch,
  timeline: RunTimeline,
  /** `longestTask` */
  background: number | null,
  { t, serverOf }: Around,
): { title: string; did: string | null } {
  const own = ownTime(stretch, timeline);
  const ms = own === null ? background : Math.max(own, background ?? 0);
  const thoughts = stretch.blocks.every(
    (block) => block.kind === "thinking" && block.items.every(({ kind }) => kind === "thought"),
  );
  if (thoughts) {
    const brief = ms === null || ms < 1000;
    const time = brief ? null : formatWorkedDuration(ms);
    return { title: time ? t("steps.thoughtFor", { time }) : t("steps.title"), did: null };
  }
  const title =
    ms === null
      ? t("worked.worked", { ns: "chat" })
      : `${t("worked.workedFor", { ns: "chat" })} ${formatWorkedDuration(ms)}`;
  return { title, did: doneIn(stretch, { t, serverOf }) };
}
