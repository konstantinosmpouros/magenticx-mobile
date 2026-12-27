/** The ways between conversations, and out of one that is not there any more. */
import { useRouter } from "expo-router";

import { useWorkspace } from "@/shared/workspace";

/** Open a conversation. It lies on home, so back from it never walks through the ones read before. */
export function useOpen() {
  const router = useRouter();
  return (conversationId: string) => {
    router.dismissTo("/");
    router.push(`/chat/${encodeURIComponent(conversationId)}`);
  };
}

/**
 * Ask it before a conversation goes, while it is known what stands under what, and call what it
 * gives once it is gone. If it was on the screen, that leads to the one it stood under, or home.
 * The ones under it go with it, so from those it leads home too.
 */
export function useWayOut() {
  const router = useRouter();
  const open = useOpen();
  return (conversationId: string) => {
    const { recent, conversations } = useWorkspace.getState();
    const known = [...Object.values(conversations), ...recent];
    const parentId = known.find(({ id }) => id === conversationId)?.parentId;
    const under = known.filter((item) => item.parentId === conversationId).map(({ id }) => id);
    return () => {
      const { front } = useWorkspace.getState();
      if (front === conversationId && parentId) open(parentId);
      else if (front && [conversationId, ...under].includes(front)) router.dismissTo("/");
    };
  };
}
