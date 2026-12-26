/** Notifications as the phone has them: may the app show one, where one comes to, and which are on the screen. */
import { isRunningInExpoGo } from "expo";
import {
  AndroidImportance,
  clearLastNotificationResponse,
  dismissAllNotificationsAsync,
  dismissNotificationAsync,
  getDevicePushTokenAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
  unregisterForNotificationsAsync,
  type NotificationPermissionsStatus,
} from "expo-notifications";
import { t } from "i18next";
import { Platform } from "react-native";
import { create } from "zustand";

/** The bridge names it in its messages, and the app's build as the default (`app.config.ts`). */
const CHANNEL = "conversations";

/** Messages come straight from Google's service, so on Android, and in an app built with our name. */
export const canBeTold = () => Platform.OS === "android" && !isRunningInExpoGo();

/** `askable`: Android would still show its own question. `refused`: only its settings can change it now. */
export type Permission = "granted" | "askable" | "refused";

/** What Android allows, as it was last read. The person can change it behind the app's back. */
export const usePermission = create<{ permission?: Permission }>()(() => ({}));

function keep({ granted, canAskAgain }: NotificationPermissionsStatus): Permission {
  const permission = granted ? "granted" : canAskAgain ? "askable" : "refused";
  usePermission.setState({ permission });
  return permission;
}

export const readPermission = async () => keep(await getPermissionsAsync());

/** Android asks nothing, and gives no address, before there is a channel. Its name follows the language. */
export async function openChannel(): Promise<void> {
  await setNotificationChannelAsync(CHANNEL, {
    name: t("notifications.channel"),
    importance: AndroidImportance.HIGH,
  });
}

export async function askPermission(): Promise<Permission> {
  await openChannel();
  return keep(await requestPermissionsAsync());
}

/** Where messages reach this phone. Whoever holds it can send one, so it is never logged. */
export async function readAddress(): Promise<string> {
  return String((await getDevicePushTokenAsync()).data);
}

/** Take a conversation's notification off the screen. The bridge tags each with its conversation. */
export async function putAway(conversationId: string): Promise<void> {
  await dismissNotificationAsync(conversationId).catch(() => undefined);
}

/**
 * Nothing of this person's is left to see, and nothing more comes: the address dies here
 * too, for a sign-out the platform did not hear of.
 */
export async function forgetPhone(): Promise<void> {
  clearLastNotificationResponse();
  await dismissAllNotificationsAsync().catch(() => undefined);
  await unregisterForNotificationsAsync().catch(() => undefined);
}
