/**
 * "Where we left off", when an old conversation is opened. One that was written before comes with
 * its message and shows by itself; only when there is none it is asked for, once. It shows while
 * its message is still the last one. Nobody asked for it, so a failure shows nothing.
 */
import { useEffect, useState } from "react";

import { closeRecap, fetchRecap } from "@/core";
import { attempt, useWorkspace } from "@/shared/workspace";

/** The platform decides; younger than this it is not even asked. */
const OLD_MS = 24 * 60 * 60 * 1000;
/** Looking through the conversations asks for nothing. */
const STAY_MS = 1500;
/** The conversation comes in first, and then what is said beside it. */
const DRAWN_MS = 350;

export type Recap = { text: string; leftAt: number };

type RecapOptions = {
  conversationId: string;
  /** The last message on the screen that the platform knows, and when it was written. */
  leaf: string | undefined;
  leftAt: number;
  /** What came with that message: nothing written yet, or the words. Empty: the person closed them. */
  written: string | null;
  /** Not now, and not here: an answer is being written, or the conversation is private. */
  quiet: boolean;
};

export function useRecap({ conversationId, leaf, leftAt, written, quiet }: RecapOptions) {
  const keep = useWorkspace((work) => work.keepRecap);
  /** What was written or closed on this phone is newer than what came with the message. */
  const text = useWorkspace((work) => (leaf && work.recaps[leaf]) ?? written);
  /** The version it opened on. Looking through the others asks nothing. */
  const [first, setFirst] = useState(leaf);
  const [gone, setGone] = useState(false);
  const [drawn, setDrawn] = useState(false);
  // Adjusted while rendering: these are remembered from the moment they are seen.
  if (first === undefined && leaf !== undefined) setFirst(leaf);
  if (!gone && leaf !== undefined && first !== undefined && leaf !== first) setGone(true);

  const here = first !== undefined;
  useEffect(() => {
    if (!here) return;
    const timer = setTimeout(() => setDrawn(true), DRAWN_MS);
    return () => clearTimeout(timer);
  }, [here]);

  const wanted = !gone && !quiet && text === null ? leaf : undefined;
  useEffect(() => {
    if (wanted === undefined || Date.now() - leftAt < OLD_MS) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      const { done } = await attempt((userId) =>
        fetchRecap(userId, conversationId, wanted, request.signal),
      );
      if (request.signal.aborted) return;
      if (done) keep(wanted, done);
      else setGone(true);
    }, STAY_MS);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [wanted, leftAt, conversationId, keep]);

  /** It is not shown for this message again, on any device. */
  const close = () => {
    if (leaf === undefined) return;
    keep(leaf, "");
    void attempt((userId) => closeRecap(userId, conversationId, leaf));
  };
  const recap: Recap | null = text && drawn && !gone && !quiet ? { text, leftAt } : null;
  return { recap, close };
}
