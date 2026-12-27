/** What the account's phones are told of, and which ones they are. */
import type { NotificationChoices, NotificationSettings } from "@/core";
import { allowNotifications, chooseNotifications, KINDS, readNotifications } from "@/shared/push";
import { attempt, type SendProblem } from "@/shared/workspace";

import { held } from "./held";

/** `null` on a platform that does not know of notifications. */
export const notifications = held<NotificationSettings | null>("notifications", readNotifications);

/** Shown at once, and taken back if the platform refuses. */
export async function changeNotifications(
  next: Partial<NotificationChoices>,
): Promise<SendProblem | undefined> {
  const before = notifications.now();
  if (!before) return;
  notifications.change((now) => now && { ...now, ...next });
  const { problem } = await attempt((userId) => chooseNotifications(userId, next));
  // Only this choice goes back: another one may have been made meanwhile.
  if (problem) {
    const mine = KINDS.filter((kind) => kind in next).map((kind) => [kind, before[kind]]);
    notifications.change((now) => now && { ...now, ...Object.fromEntries(mine) });
  }
  return problem;
}

/** Android asks the person, and with a yes this phone joins the list. */
export async function allowHere(): Promise<void> {
  if ((await allowNotifications()) === "granted") await notifications.bring();
}
