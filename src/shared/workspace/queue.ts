/**
 * What the person wrote while an answer was being written. It waits on the platform: the
 * agent reads it at its next step, or it is sent when the answer ends.
 *
 * The conversation in front is told what still waits, so another device's words show too.
 */
import { create } from "zustand";

import { deleteQueuedMessage, type QueuedMessage } from "@/core";
import { ApiError, useSession } from "@/shared/session";

import type { SendProblem, UserMessage } from "./types";

/** `sending` and `problem` are of the ones that are not there yet: those are known only here. */
export type WaitingWords = Pick<UserMessage, "id" | "text" | "command" | "to" | "sending"> & {
  problem?: SendProblem;
};

/** The platform's own limit for one conversation. */
export const MOST_WAITING = 5;

type Queue = { queues: Record<string, WaitingWords[]> };
const NONE: WaitingWords[] = [];

export const useQueue = create<Queue>()(() => ({ queues: {} }));

/** How often the platform said what waits, by conversation: its last word is the one that stands. */
const heard = new Map<string, number>();
export const timesHeard = (conversationId: string): number => heard.get(conversationId) ?? 0;

export const waitingWords = (conversationId: string): WaitingWords[] =>
  useQueue.getState().queues[conversationId] ?? NONE;

const change = (conversationId: string, edit: (now: WaitingWords[]) => WaitingWords[]) =>
  useQueue.setState(({ queues }) => ({
    queues: { ...queues, [conversationId]: edit(queues[conversationId] ?? NONE) },
  }));

const isHere = ({ sending, problem }: WaitingWords) => Boolean(sending ?? problem);

/** Put words in, or say how it goes with the ones that are in. */
export const putInQueue = (conversationId: string, words: WaitingWords): void =>
  change(conversationId, (now) =>
    now.some(({ id }) => id === words.id)
      ? now.map((item) => (item.id === words.id ? words : item))
      : [...now, words],
  );

export const dropFromQueue = (conversationId: string, id: string): void =>
  change(conversationId, (now) => now.filter((item) => item.id !== id));

/** The platform's whole list. What is still on its way from here stays, until it is in there. */
export function hearQueue(conversationId: string, messages: QueuedMessage[]): void {
  heard.set(conversationId, timesHeard(conversationId) + 1);
  change(conversationId, (now) => {
    const there = messages.flatMap(({ id, content, commandName }) =>
      id ? [{ id, text: content, command: commandName ?? undefined }] : [],
    );
    const arrived = there.filter(({ id }) => !now.some((item) => item.id === id));
    const here = now.filter((item) => {
      if (!isHere(item)) return false;
      const at = item.sending ? arrived.findIndex(({ text }) => text === item.text) : -1;
      if (at >= 0) arrived.splice(at, 1);
      return at < 0;
    });
    return [...there, ...here];
  });
}

/**
 * Take words back before the agent has them. Answers with them, or with nothing when it
 * was too late. Fails when nobody could say.
 */
export async function takeBack(conversationId: string, id: string): Promise<WaitingWords | null> {
  const words = waitingWords(conversationId).find((item) => item.id === id);
  if (!words || words.sending) return null;
  dropFromQueue(conversationId, id);
  if (words.problem) return words;
  const { user } = useSession.getState();
  try {
    if (!user) throw new ApiError(401);
    await deleteQueuedMessage(user.id, conversationId, id);
    return words;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    if (useSession.getState().user?.id === user?.id) putInQueue(conversationId, words);
    throw error;
  }
}

/** Nobody tells about this conversation any more: what the platform holds is asked again when it is opened. */
export const leaveQueue = (conversationId: string): void =>
  change(conversationId, (now) => now.filter(isHere));

export function forgetQueue(): void {
  heard.clear();
  useQueue.setState({ queues: {} });
}
