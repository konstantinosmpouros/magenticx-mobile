/** The panel of what is being looked at. What is in it goes on living while it is open. */
import { use } from "react";
import { useTranslation } from "react-i18next";

import {
  resolveSubagentParents,
  taskAncestry,
  type AttachmentOut,
  type RunTimeline,
  type SubagentBlock,
  type TimelineBlock,
} from "@/core";
import { Sheet } from "@/shared/ui/panels";
import { useTasks, type AgentMessage, type ChatMessage } from "@/shared/workspace";

import { drawnBlocks } from "../../answer";
import { ServerNames } from "../../hooks/useServers";
import { AnswerPlace, type useLooks } from "../../look";
import { longestTask, stretchAt, stretchTitle } from "../../worked";
import { helperName, titled } from "../HelperCard";
import { HelperLook } from "./HelperLook";
import { Parts } from "./Part";
import { ReadLook } from "./ReadLook";
import { ResearchLook } from "./ResearchLook";
import { SourcesLook } from "./SourcesLook";
import { TaskLook } from "./TaskLook";
import { WorkflowLook } from "./WorkflowLook";
import { WorkLook } from "./WorkLook";

const NONE: AttachmentOut[] = [];

type LookPanelProps = {
  looks: ReturnType<typeof useLooks>;
  conversationId: string;
  messages: ChatMessage[];
};

export function LookPanel({ looks, conversationId, messages }: LookPanelProps) {
  const { t } = useTranslation();
  const { open, current, depth, look, back, close } = looks;
  const serverOf = use(ServerNames);
  const tree = useTasks(({ trees }) => trees[conversationId]);
  if (!current) return null;

  const messageId = "messageId" in current ? (current.messageId ?? "") : "";
  const message = messages.find(
    (item): item is AgentMessage => item.id === messageId && item.role === "assistant",
  );
  const above = (names: string[]) => names.slice(0, -1).join(" › ") || undefined;
  /** A page to read takes the whole height; the rest is as tall as what is in it. */
  const frame = {
    open,
    tall: current.kind === "read",
    onClose: close,
    onBack: depth > 1 ? back : undefined,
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
      case "work": {
        const { timeline, running = false } = message ?? {};
        const stretch = timeline && stretchAt(drawnBlocks(timeline, running), current.id);
        const last = stretch?.blocks.at(-1);
        const going = running && last?.kind === "thinking" && last.endedAt === undefined;
        const said =
          stretch && !going
            ? stretchTitle(stretch, timeline, longestTask(stretch, tree?.tasks), { t, serverOf })
            : null;
        return (
          <Sheet
            {...frame}
            page={`work ${current.id}`}
            title={said?.title ?? t("helper.running")}
            under={said?.did ?? undefined}
          >
            {message && stretch ? <WorkLook message={message} stretch={stretch} /> : null}
          </Sheet>
        );
      }
      case "page":
        return (
          <Sheet
            {...frame}
            page={`${depth} ${current.title}`}
            title={current.title}
            under={current.under}
          >
            <Parts key={depth}>{current.body}</Parts>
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
          <Sheet
            {...frame}
            page={current.id}
            title={block ? helperName(block) : ""}
            under={block && message ? above(lineOf(block, message.timeline)) : undefined}
          >
            {block && message ? (
              <HelperLook key={current.id} block={block} message={message} />
            ) : null}
          </Sheet>
        );
      }
      case "task": {
        const line = tree ? taskAncestry(tree, current.id).map(({ name }) => titled(name)) : [];
        return (
          <Sheet
            {...frame}
            page={current.id}
            title={line.at(-1) ?? helperName({})}
            under={above(line)}
          >
            <TaskLook
              key={current.id}
              conversationId={conversationId}
              taskId={current.id}
              onLeave={close}
            />
          </Sheet>
        );
      }
    }
  };
  return (
    <AnswerPlace
      value={{
        ...{ conversationId, messageId, made: message?.made ?? NONE, look },
        owner: current.kind === "task" ? current.id : undefined,
      }}
    >
      {content()}
    </AnswerPlace>
  );
}

/** The names from the first sub-agent down to this one. */
function lineOf(block: SubagentBlock, { blocks }: RunTimeline): string[] {
  const helpers = blocks.filter((one) => one.kind === "subagent");
  const parents = resolveSubagentParents(helpers);
  const names: string[] = [];
  for (let at = helpers.indexOf(block); at >= 0; at = parents[at])
    names.unshift(helperName(helpers[at]));
  return names;
}

type Of<K extends TimelineBlock["kind"]> = Extract<TimelineBlock, { kind: K }>;
