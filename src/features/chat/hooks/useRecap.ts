/**
 * "Where we left off": asked for once when an old conversation is opened, and shown while its
 * message is still the last one. Nobody asked for it, so a failure shows nothing.
 */
import { useEffect, useState } from "react";

import { closeRecap, fetchRecap } from "@/core";
import { attempt } from "@/shared/workspace";

/** The platform decides; younger than this it is not even asked. */
const OLD_MS = 24 * 60 * 60 * 1000;
/** Looking through the conversations asks for nothing. */
const STAY_MS = 1500;

export type Recap = { messageId: string; text: string; leftAt: number };

type RecapOptions = {
  conversationId: string;
  /** The last message on the screen that the platform knows, and when it was written. */
  leaf: string | undefined;
  leftAt: number;
  /** Not now, and not here: an answer is being written, or the conversation is private. */
  quiet: boolean;
  /** Something else speaks over the bar: it gives way for good. */
  replaced: boolean;
};

export function useRecap({ conversationId, leaf, leftAt, quiet, replaced }: RecapOptions) {
  const [recap, setRecap] = useState<Recap | null>(null);
  /** The version it opened on. Looking through the others asks nothing. */
  const [first, setFirst] = useState(leaf);
  const [gone, setGone] = useState(false);
  // Adjusted while rendering: these are remembered from the moment they are seen.
  if (first === undefined && leaf !== undefined) setFirst(leaf);
  if (!gone && (replaced || (leaf !== undefined && first !== undefined && leaf !== first)))
    setGone(true);

  const wanted = !gone && !quiet && recap === null ? leaf : undefined;
  useEffect(() => {
    if (wanted === undefined || Date.now() - leftAt < OLD_MS) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      const { done } = await attempt((userId) =>
        fetchRecap(userId, conversationId, wanted, request.signal),
      );
      if (request.signal.aborted) return;
      if (done) setRecap({ messageId: wanted, text: done, leftAt });
      else setGone(true);
    }, STAY_MS);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [wanted, leftAt, conversationId]);

  /** It is not shown for this message again, on any device. */
  const close = () => {
    setGone(true);
    if (recap) void attempt((userId) => closeRecap(userId, conversationId, recap.messageId));
  };
  return { recap: gone || quiet ? null : recap, close };
}
