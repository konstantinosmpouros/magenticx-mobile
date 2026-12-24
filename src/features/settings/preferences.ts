/** What the person chose for all their devices. The platform keeps it as one document. */
import {
  getEmbeddingModel,
  getUserPreferences,
  setEmbeddingModel,
  updateUserPreferences,
  type UserPreferences,
} from "@/core";
import { attempt, type SendProblem } from "@/shared/workspace";

import { held } from "./held";

/** One change at a time: each one writes the whole document. */
let last: Promise<unknown> = Promise.resolve();

/** Asked for after what is still being written, or it would bring back how things were before it. */
export const preferences = held("preferences", (userId) =>
  last.then(() => getUserPreferences(userId)),
);
export const searchModel = held("searchModel", getEmbeddingModel);

/** Shown at once, and taken back if the platform refuses. */
export function changePreferences(
  next: Partial<UserPreferences>,
): Promise<SendProblem | undefined> {
  const before = preferences.now();
  if (!before) return Promise.resolve("failed");
  preferences.change((now) => ({ ...now, ...next }) as typeof now);
  const change = last.then(async () => {
    // Read again first: what was changed on the computer meanwhile must not be lost.
    const { problem } = await attempt(async (userId) =>
      updateUserPreferences(userId, { ...(await getUserPreferences(userId)), ...next }),
    );
    if (!problem) return undefined;
    const old = Object.fromEntries(
      Object.keys(next).map((name) => [name, before[name as keyof typeof before]]),
    );
    preferences.change((now) => ({ ...now, ...old }));
    return problem;
  });
  last = change;
  return change;
}

/** Every message is read again with the new one, on the person's key. */
export async function changeSearchModel(spec: string): Promise<SendProblem | undefined> {
  const { done, problem } = await attempt((userId) => setEmbeddingModel(userId, spec));
  if (done) searchModel.change(() => done);
  return problem;
}
