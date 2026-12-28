/** Which conversation the person has before them, so that it is not unread any more, and nothing rings about it: here and on their other devices. */
import { useEffect } from "react";
import { AppState } from "react-native";

import { useVoice } from "@/shared/voice";
import { useWorkspace } from "@/shared/workspace";

import { sayWasSeen } from "./platform";

/** A question reaches the screen a moment before the platform has it saved, so it is said twice. */
const AGAIN_MS = 2000;

type Work = ReturnType<typeof useWorkspace.getState>;

/** By the platform's id, read or heard. Nothing while the platform does not know it yet. */
function shown({ front, renamed, conversations }: Work, spoken: string | null): string | undefined {
  const here = front ?? spoken;
  if (!here) return;
  const id = renamed[here] ?? here;
  return conversations[id]?.saved === false ? undefined : id;
}

export const onScreen = (): string | undefined =>
  shown(useWorkspace.getState(), useVoice.getState().conversationId);

export function useOnScreen(): string | undefined {
  const spoken = useVoice((voice) => voice.conversationId);
  return useWorkspace((work) => shown(work, spoken));
}

/** Changes when an answer ends in it, or something of it begins to wait for the person. */
function newsOf({ conversations, waiting }: Work, id: string | undefined): string {
  if (!id) return "";
  const ended = conversations[id]?.messages.findLast(
    (message) => message.role === "assistant" && !message.running,
  );
  const asked = waiting.filter((item) => item.conversationId === id);
  return [ended?.id, ...asked.map((item) => item.id)].join(" ");
}

/** Tells the platform what this person sees, for as long as the app is before them. */
export function useSeen(userId: string | undefined): void {
  const id = useOnScreen();
  const news = useWorkspace((work) => newsOf(work, id));
  useEffect(() => {
    if (!userId || !id) return;
    let again: ReturnType<typeof setTimeout> | undefined;
    const say = () => {
      if (AppState.currentState !== "active") return;
      // Here at once, not at the next reading of the list.
      useWorkspace.getState().read(id);
      void sayWasSeen(userId, id);
    };
    const tell = () => {
      clearTimeout(again);
      say();
      again = setTimeout(say, AGAIN_MS);
    };
    tell();
    const back = AppState.addEventListener("change", (state) => {
      if (state === "active") tell();
    });
    return () => {
      clearTimeout(again);
      back.remove();
    };
  }, [userId, id, news]);
}
