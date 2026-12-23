/** The work of a sub-agent, as it goes: what it was asked, what it did and what it said. */
import { useTranslation } from "react-i18next";

import { subagentRunStatus, subagentTree, type SubagentBlock } from "@/core";
import { Txt } from "@/shared/ui/Txt";
import type { AgentMessage } from "@/shared/workspace";

import { AnswerText } from "../AnswerBlocks";
import { HelperCard } from "../HelperCard";
import { WorkBlock } from "../WorkBlock";
import { Part, Parts } from "./Part";

export function HelperLook({ block, message }: { block: SubagentBlock; message: AgentMessage }) {
  const { t } = useTranslation();
  const { timeline, running } = message;
  const status = subagentRunStatus(block, timeline, running);
  const inside = subagentTree(timeline).childrenOf(block);
  const asked = block.prompt || block.description;
  return (
    <Parts>
      {status ? (
        <Txt color="muted" accessibilityLiveRegion="polite">
          {t(`helper.${status}`)}
        </Txt>
      ) : null}
      {asked ? <Asked text={asked} /> : null}
      {inside.map((child) => (
        <HelperCard key={child.id} block={child} timeline={timeline} running={running} />
      ))}
      {block.blocks.map((part) =>
        part.kind === "thinking" ? (
          <WorkBlock key={part.id} block={part} />
        ) : (
          <AnswerText key={part.id} text={part.text} running={status === "running"} />
        ),
      )}
    </Parts>
  );
}

/** What it was asked to do: often long, and written for an agent. */
export function Asked({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <Part title={t("helper.asked")}>
      <Txt variant="small" color="muted" numberOfLines={8} selectable>
        {text}
      </Txt>
    </Part>
  );
}
