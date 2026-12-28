/** Keeps the notifications in step with who is signed in, what is on the screen, and what is tapped. */
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useEffectEvent } from "react";
import { useTranslation } from "react-i18next";
import { AppState } from "react-native";

import { openWorkflowRun } from "@/shared/pages";
import { useSession } from "@/shared/session";
import { usePanels } from "@/shared/ui/panels";
import { useWorkspace } from "@/shared/workspace";

import { readMessage, type ConversationMessage, type Message } from "./message";
import { onScreen, useOnScreen, useSeen } from "./onScreen";
import { canBeTold, putAway } from "./phone";
import { leavePhone, tellPlatform } from "./platform";

/** How long a request may take to arrive after its conversation was opened from a notification. */
const REQUEST_MS = 15_000;

/** The conversation whose own screen is in front, by the platform's id: a tap has nowhere to go then. */
const inFront = () => {
  const { front, renamed } = useWorkspace.getState();
  return front && (renamed[front] ?? front);
};

/** While the app is open it decides itself: what the person already looks at needs no notification. */
export function startPush(): void {
  if (!canBeTold()) return;
  Notifications.setNotificationHandler({
    handleNotification: async ({ request }) => {
      const { status, guest } = useSession.getState();
      const message = readMessage(request.content.data);
      // A schedule is always told: nobody sits and waits for it, even with its conversation open.
      const read =
        message &&
        "conversationId" in message &&
        !message.scheduleId &&
        message.conversationId === onScreen();
      const show = status === "signedIn" && !guest && !read;
      return {
        shouldShowBanner: show,
        shouldShowList: show,
        shouldPlaySound: show,
        shouldSetBadge: false,
      };
    },
  });
}

/** `ready`: the person is signed in and the screens are there to go to. */
export function usePush(ready: boolean): void {
  const router = useRouter();
  const { language } = useTranslation().i18n;
  const personId = useSession(({ user }) => user?.id);
  const guest = useSession((session) => session.guest);
  const userId = guest ? undefined : personId;
  const front = useOnScreen();
  // A guest's list has its unread ones too. The platform on the phone hears it.
  useSeen(personId);

  useEffect(() => {
    if (!userId || !canBeTold()) return;
    const changed = Notifications.addPushTokenListener(({ data }) => {
      void tellPlatform(String(data));
    });
    // They may come back from the phone's settings, where they changed what the app may do.
    const back = AppState.addEventListener("change", (state) => {
      if (state === "active") void tellPlatform();
    });
    return () => {
      changed.remove();
      back.remove();
      void leavePhone();
    };
  }, [userId]);
  useEffect(() => {
    if (userId) void tellPlatform();
  }, [userId, language]);

  // Once a conversation is on the screen, its notification has nothing left to say.
  useEffect(() => {
    if (!front || !canBeTold()) return;
    void putAway(front);
    const back = AppState.addEventListener("change", (state) => {
      if (state === "active") void putAway(front);
    });
    return () => back.remove();
  }, [front]);

  const goToConversation = ({ conversationId, kind, targetId }: ConversationMessage) => {
    if (inFront() !== conversationId) {
      usePanels.getState().closeAll();
      router.dismissTo("/");
      router.push(`/chat/${conversationId}`);
    }
    if (kind !== "needs_you") return;
    showRequest(conversationId, targetId, (id) =>
      router.push(`/approvals/${encodeURIComponent(id)}`),
    );
  };
  const go = useEffectEvent((message: Message) => {
    if ("workflowId" in message) openWorkflowRun(message.workflowId, message.targetId);
    else goToConversation(message);
  });
  useEffect(() => {
    if (!ready || !userId || !canBeTold()) return;
    const open = ({ notification }: Notifications.NotificationResponse) => {
      // Answered here: it must not open again with the app's next start.
      Notifications.clearLastNotificationResponse();
      const message = readMessage(notification.request.content.data);
      if (message) go(message);
    };
    // The tap that started the app came before anybody listened.
    const first = Notifications.getLastNotificationResponse();
    if (first) open(first);
    const taps = Notifications.addNotificationResponseReceivedListener(open);
    return () => taps.remove();
  }, [ready, userId]);
}

/**
 * The request for approval a notification was about, once its conversation has brought it, so
 * that back leads there. A question stays in the conversation, which is where it is answered.
 */
function showRequest(
  conversationId: string,
  targetId: string | undefined,
  show: (id: string) => void,
): void {
  const look = () => {
    if (inFront() !== conversationId) return;
    const request = useWorkspace
      .getState()
      .waiting.find(
        (item) => item.conversationId === conversationId && (!targetId || item.runId === targetId),
      );
    if (!request) return;
    end();
    if (request.kind === "approval") show(request.id);
  };
  const stop = useWorkspace.subscribe(look);
  const timer = setTimeout(stop, REQUEST_MS);
  const end = () => {
    stop();
    clearTimeout(timer);
  };
  look();
}
