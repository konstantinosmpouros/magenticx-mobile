/** Every page the answers of a conversation may point at. */
import { createContext, useEffect, useState } from "react";

import {
  buildSourceRegistry,
  getConversationSources,
  sameRegistry,
  type CitationSource,
  type CitationSourceMap,
} from "@/core";
import { useSession } from "@/shared/session";
import { useTasks, type ChatMessage } from "@/shared/workspace";

import { idsIn } from "../sources";

const NONE: CitationSourceMap = new Map();
export const Sources = createContext(NONE);

export function useSources(conversationId: string, messages: ChatMessage[]): CitationSourceMap {
  const userId = useSession((session) => session.user?.id);
  const tree = useTasks((tasks) => tasks.trees[conversationId]);
  /** Those of answers this phone never followed. */
  const [stored, setStored] = useState<CitationSource[]>([]);
  const [registry, setRegistry] = useState(NONE);

  const answers = messages.flatMap((message) =>
    message.role === "assistant" ? [message.timeline] : [],
  );
  const work = Object.values(tree?.nodes ?? {}).map(({ timeline }) => timeline);
  const next = buildSourceRegistry({ durable: stored, timelines: [...work, ...answers] });
  // The same map while nothing changed, or every message would be drawn again with each word.
  const same = sameRegistry(registry, next);
  if (!same) setRegistry(next);

  const unknown = [...work, ...answers]
    .flatMap(idsIn)
    .filter((id) => !next.has(id))
    .join();
  useEffect(() => {
    if (!unknown || !userId) return;
    let here = true;
    // Not found: the marks are simply left out.
    getConversationSources(userId, conversationId).then(
      (sources) => here && setStored(sources),
      () => undefined,
    );
    return () => {
      here = false;
    };
  }, [unknown, userId, conversationId]);
  return same ? registry : next;
}
