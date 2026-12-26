/** Whether the account's phones are told, and which ones they are. */
import {
  allowNotifications,
  readNotifications,
  switchNotifications,
  type NotificationSettings,
} from "@/shared/push";
import { attempt, type SendProblem } from "@/shared/workspace";

import { held } from "./held";

/** `null` on a platform that does not know of notifications. */
export const notifications = held<NotificationSettings | null>("notifications", readNotifications);

/** Shown at once, and taken back if the platform refuses. */
export async function changePush(push: boolean): Promise<SendProblem | undefined> {
  const put = (on: boolean) => notifications.change((now) => now && { ...now, push: on });
  put(push);
  const { done, problem } = await attempt((userId) => switchNotifications(userId, push));
  if (done) notifications.change(() => done);
  else put(!push);
  return problem;
}

/** Android asks the person, and with a yes this phone joins the list. */
export async function allowHere(): Promise<void> {
  if ((await allowNotifications()) === "granted") await notifications.bring();
}
