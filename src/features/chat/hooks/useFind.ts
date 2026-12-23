/** Looking for words in the open conversation, message by message, from the last one back. */
import { useState } from "react";

import { holds } from "@/shared/find";
import type { ChatMessage } from "@/shared/workspace";

import { wordsOf } from "../answer";

export type Find = {
  query: string;
  look: (query: string) => void;
  /** Which of the messages found it is, and how many there are. */
  at: number;
  total: number;
  step: (by: 1 | -1) => void;
  close: () => void;
};

export function useFind(messages: ChatMessage[]) {
  const [state, setState] = useState<{ query: string; back: number } | null>(null);
  const query = state?.query ?? "";
  const hits = query.trim()
    ? messages.flatMap((message, index) => (holds(wordsOf(message), query) ? [index] : []))
    : [];
  const total = hits.length;
  // Counted from the end, where the reading was.
  const at = total > 0 ? total - 1 - ((state?.back ?? 0) % total) : 0;
  const find: Find | null = state && {
    ...{ query, at, total },
    look: (next) => setState({ query: next, back: 0 }),
    step: (by) =>
      setState((now) =>
        now && total > 0 ? { ...now, back: (now.back - by + total) % total } : now,
      ),
    close: () => setState(null),
  };
  return {
    find,
    start: () => setState({ query: "", back: 0 }),
    /** The message to bring before the eyes. */
    index: total > 0 ? hits[at] : -1,
  };
}
