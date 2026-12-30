/** What of an answer is being looked at more closely: a card or a source opens it, in a panel. */
import { createContext, use, useState, type ReactNode } from "react";

import type { AttachmentOut } from "@/core";
import type { StoredFile } from "@/shared/files";

export type Look =
  | {
      kind: "read";
      title: string;
      messageId: string;
      /** A document the agent goes on writing: always as it is now. */
      path?: string;
      /** The file as it was kept. */
      file?: StoredFile;
      /** The research it came from. */
      researchId?: string;
    }
  /** Without `ids`, all the sources of the answer. */
  | { kind: "sources"; messageId?: string; ids?: string[] }
  /** What it did in one stretch of its work: the one with this block. */
  | { kind: "work"; messageId: string; id: string }
  | { kind: "research"; messageId: string; id: string }
  | { kind: "workflow"; messageId: string; id: string }
  | { kind: "helper"; messageId: string; id: string }
  | { kind: "task"; id: string }
  /** Something that is past and goes on no more: what a tool brought, or a part of that. */
  | ({ kind: "page" } & Page);

export type Page = { title: string; under?: string; body: ReactNode };

export type ReadAbout = Extract<Look, { kind: "read" }>;

/** Where a block is drawn: what its cards need to open. */
type Place = {
  conversationId: string;
  messageId: string;
  /** The background work this is a part of. Nothing: the answer of the agent the person talks to. */
  owner?: string;
  /** Files the agent made for this answer. */
  made: AttachmentOut[];
  look: (look: Look) => void;
};

export const AnswerPlace = createContext<Place>({
  ...{ conversationId: "", messageId: "", made: [] },
  look: () => undefined,
});
export const usePlace = (): Place => use(AnswerPlace);

/** Several can be open, each from the one before it. */
export function useLooks() {
  const [{ open, trail }, setLooks] = useState<{ open: boolean; trail: Look[] }>({
    open: false,
    trail: [],
  });
  return {
    open,
    /** Stays after it closed, for as long as it takes to slide away. */
    current: trail.at(-1),
    depth: trail.length,
    look: (next: Look) =>
      setLooks((now) => ({ open: true, trail: now.open ? [...now.trail, next] : [next] })),
    back: () => setLooks((now) => ({ ...now, trail: now.trail.slice(0, -1) })),
    close: () => setLooks((now) => ({ ...now, open: false })),
  };
}
