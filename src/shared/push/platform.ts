/** Notifications as the platform has them: what is told, the phones it tells, and this one among them. */
import i18n from "i18next";
import { z } from "zod";

import { requestJson, requestVoid } from "@/core";
import { ApiError, useSession } from "@/shared/session";

import {
  askPermission,
  canBeTold,
  forgetPhone,
  openChannel,
  readAddress,
  readPermission,
  type Permission,
} from "./phone";

/** The kinds of news, in the order they are shown. */
export const KINDS = ["answers", "questions", "schedules", "workflows"] as const;

const NotificationsSchema = z.object({
  /** False where the platform cannot send any yet. */
  available: z.boolean(),
  /** What ended in a conversation, well or badly. The same goes for the two last ones. */
  answers: z.boolean(),
  /** Everything that waits for the person, wherever it is. */
  questions: z.boolean(),
  schedules: z.boolean(),
  workflows: z.boolean(),
  phones: z.array(z.object({ device: z.string().nullish(), system: z.string().nullish() })),
});
export type NotificationSettings = z.infer<typeof NotificationsSchema>;
/** What the person decides, for all their phones. */
export type NotificationChoices = Pick<NotificationSettings, (typeof KINDS)[number]>;

/** Whether there is any news left to tell a phone. */
export const tellsAnything = (settings: NotificationSettings): boolean =>
  settings.available && KINDS.some((kind) => settings[kind]);

const pathOf = (userId: string) => `/api/v1/notifications/${encodeURIComponent(userId)}`;

/** `null` on a platform that does not know of notifications: then the app says nothing of them either. */
export async function readNotifications(userId: string): Promise<NotificationSettings | null> {
  try {
    return await requestJson(pathOf(userId), { schema: NotificationsSchema });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Only what is given changes. */
export const chooseNotifications = (
  userId: string,
  choices: Partial<NotificationChoices>,
): Promise<NotificationSettings> =>
  requestJson(pathOf(userId), { method: "PUT", body: choices, schema: NotificationsSchema });

/** The person has this conversation before them. Not getting there costs one notification too many. */
export const sayWasSeen = (userId: string, conversationId: string): Promise<void> =>
  requestVoid(`${pathOf(userId)}/seen`, {
    method: "POST",
    body: { conversation_id: conversationId },
  }).catch(() => undefined);

/** What the platform was last told since the app started, so that it hears each thing once. */
let told = "";
/** One thing at a time: a sign-out must not be overtaken by what was said before it. */
let last: Promise<unknown> = Promise.resolve();
const next = <T>(work: () => Promise<T>): Promise<T> => {
  const mine = last.then(work);
  last = mine.catch(() => undefined);
  return mine;
};

/** Whoever has an account and is signed in. */
const person = () => {
  const { user, guest } = useSession.getState();
  return guest ? undefined : user?.id;
};

async function say(address?: string): Promise<void> {
  const userId = person();
  if (!userId || !canBeTold()) return;
  await openChannel();
  const granted = (await readPermission()) === "granted";
  const token = granted ? (address ?? (await readAddress())) : null;
  const { language } = i18n;
  const news = JSON.stringify([userId, token, language]);
  if (news === told || person() !== userId) return;
  const path = `${pathOf(userId)}/device`;
  try {
    // A phone that may show nothing is not one that is told.
    await (token
      ? requestVoid(path, { method: "PUT", body: { token, language } })
      : requestVoid(path, { method: "DELETE" }));
  } catch (error) {
    // No such thing on this platform, or not for this session: no use in asking again.
    if (!(error instanceof ApiError && (error.status === 404 || error.status === 403))) throw error;
  }
  told = news;
}

/** Tell the platform how to reach this phone. What does not get there is said again the next time. */
export const tellPlatform = (address?: string): Promise<void> =>
  next(() => say(address)).catch(() => undefined);

/** Show Android's own question, and have the platform know the answer before it is told here. */
export async function allowNotifications(): Promise<Permission> {
  const permission = await askPermission();
  await tellPlatform();
  return permission;
}

export const leavePhone = (): Promise<void> =>
  next(async () => {
    told = "";
    await forgetPhone();
  });
