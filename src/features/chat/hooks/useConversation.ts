/**
 * The conversation a screen draws. With voice in front of it, an answer goes on being written
 * here with nobody to see it: until the screen is in front again it is not told, and stays as
 * it was. Coming back it is drawn once, as it is by then.
 *
 * Another version can bring thousands of words at once. Drawn in one go they hold the phone for
 * most of a second, so they are made ready in small pieces while the screen stays as it was. Not
 * while something is on its way: what is being said shows at once.
 */
import { useDeferredValue, useSyncExternalStore } from "react";

import { useWorkspace, type Conversation } from "@/shared/workspace";

const hear = (tell: () => void) => useWorkspace.subscribe(tell);
const hearNothing = () => () => undefined;
const conversationOf = (id: string) => useWorkspace.getState().conversations[id];

const isTalking = (conversation: Conversation | undefined): boolean => {
  const last = conversation?.messages.at(-1);
  return last !== undefined && (last.role === "user" ? last.sending === true : last.running);
};

export function useConversation(id: string, inFront: boolean) {
  const now = useSyncExternalStore(inFront ? hear : hearNothing, () => conversationOf(id));
  const ready = useDeferredValue(now);
  return isTalking(now) || ready?.id !== now?.id ? now : ready;
}
