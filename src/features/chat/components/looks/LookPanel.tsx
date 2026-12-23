/** The panel of what is being looked at. What is in it goes on living while it is open. */
import { useTranslation } from "react-i18next";

import type { AttachmentOut, TimelineBlock } from "@/core";
import { Sheet } from "@/shared/ui/panels";
import { OnSource } from "@/shared/ui/Markdown";
import { useTasks, type AgentMessage, type ChatMessage } from "@/shared/workspace";

import { AnswerPlace, type useLooks } from "../../look";
import { helperName } from "../HelperCard";
import { HelperLook } from "./HelperLook";
import { ReadLook } from "./ReadLook";
import { ResearchLook } from "./ResearchLook";
import { SourcesLook } from "./SourcesLook";
import { TaskLook } from "./TaskLook";
import { WorkflowLook } from "./WorkflowLook";

const NONE: AttachmentOut[] = [];

type LookPanelProps = {
  looks: ReturnType<typeof useLooks>;
  conversationId: string;
  messages: ChatMessage[];
};

export function LookPanel({ looks, conversationId, messages }: LookPanelProps) {
  const { t } = useTranslation();
  const { open, current, deep, look, back, close } = looks;
  const task = useTasks(({ trees }) =>
    current?.kind === "task" ? trees[conversationId]?.tasks[current.id] : undefined,
  );
  if (!current) return null;

  const messageId = "messageId" in current ? (current.messageId ?? "") : "";
  const message = messages.find(
    (item): item is AgentMessage => item.id === messageId && item.role === "assistant",
  );
  /** A page to read takes the whole height; the rest is as tall as what is in it. */
  const frame = {
    open,
    tall: current.kind === "read",
    onClose: close,
    onBack: deep ? back : undefined,
  };
  /** The part of the answer it is about, as it is now. */
  const part = <K extends TimelineBlock["kind"]>(kind: K, is: (block: Of<K>) => boolean) =>
    message?.timeline.blocks.find(
      (block): block is Of<K> => block.kind === kind && is(block as Of<K>),
    );

  const content = () => {
    switch (current.kind) {
      case "read":
        return (
          <ReadLook
            // Another document is read from the beginning.
            key={current.path ?? current.file?.id}
            about={current}
            frame={frame}
          />
        );
      case "sources":
        return (
          <Sheet {...frame} title={t("sources.title")}>
            <SourcesLook message={message} ids={current.ids} />
          </Sheet>
        );
      case "research": {
        const block = part("research", ({ researchId }) => researchId === current.id);
        return (
          <Sheet {...frame} title={block?.report?.title ?? block?.title ?? t("research.title")}>
            {block && message ? <ResearchLook block={block} message={message} /> : null}
          </Sheet>
        );
      }
      case "workflow": {
        const block = part("workflow_build", ({ buildId }) => buildId === current.id);
        return (
          <Sheet {...frame} title={block?.draft?.name ?? t("workflow.title")}>
            {block ? <WorkflowLook block={block} /> : null}
          </Sheet>
        );
      }
      case "helper": {
        const block = part("subagent", ({ taskId }) => taskId === current.id);
        return (
          <Sheet {...frame} title={block ? helperName(block) : ""}>
            {block && message ? <HelperLook block={block} message={message} /> : null}
          </Sheet>
        );
      }
      case "task":
        return (
          <Sheet {...frame} title={helperName({ type: task?.name })}>
            <TaskLook
              key={current.id}
              conversationId={conversationId}
              taskId={current.id}
              onLeave={close}
            />
          </Sheet>
        );
    }
  };
  return (
    <AnswerPlace value={{ conversationId, messageId, made: message?.made ?? NONE, look }}>
      <OnSource value={(ids) => look({ kind: "sources", ids })}>{content()}</OnSource>
    </AnswerPlace>
  );
}

type Of<K extends TimelineBlock["kind"]> = Extract<TimelineBlock, { kind: K }>;
