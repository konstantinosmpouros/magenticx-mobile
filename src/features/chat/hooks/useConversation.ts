/**
 * The conversation a screen draws. With voice in front of it, an answer goes on being written
 * here with nobody to see it: until the screen is in front again it is not told, and stays as
 * it was. Coming back it is drawn once, as it is by then.
 */
import { useSyncExternalStore } from "react";

import { useWorkspace } from "@/shared/workspace";

const hear = (tell: () => void) => useWorkspace.subscribe(tell);
const hearNothing = () => () => undefined;
const conversationOf = (id: string) => useWorkspace.getState().conversations[id];

export function useConversation(id: string, inFront: boolean) {
  return useSyncExternalStore(inFront ? hear : hearNothing, () => conversationOf(id));
}
