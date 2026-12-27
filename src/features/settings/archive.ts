/** The conversations that were put away, and when that happens by itself. */
import { getAutoArchive, saveAutoArchive, type AutoArchiveMonths } from "@/core";
import {
  archivedIn,
  archivedMonths,
  attempt,
  unarchive,
  type SendProblem,
} from "@/shared/workspace";

import { held } from "./held";
import { monthList } from "./monthList";

export const archiveList = monthList({ months: archivedMonths, rows: archivedIn });

export async function giveBack(id: string): Promise<SendProblem | undefined> {
  const problem = await unarchive(id);
  if (!problem) void archiveList.drop(id);
  return problem;
}

/** In months, the shortest first. Zero is never. */
export const AUTO_ARCHIVE: AutoArchiveMonths[] = [0, 1, 3, 6];
export const autoArchive = held("autoArchive", getAutoArchive);

/** Shown at once, and taken back if the platform refuses. */
export async function changeAutoArchive(next: AutoArchiveMonths): Promise<SendProblem | undefined> {
  const before = autoArchive.now();
  if (before === undefined || before === next) return;
  autoArchive.change(() => next);
  const { problem } = await attempt((userId) => saveAutoArchive(userId, next));
  // Unless something else was chosen meanwhile.
  if (problem) autoArchive.change((now) => (now === next ? before : now));
  return problem;
}
