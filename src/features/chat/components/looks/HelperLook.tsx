/** The work of a sub-agent, as it goes: what it was asked, what it did and what it said. */
import { useTranslation } from "react-i18next";

import { formatWorkedDuration, subagentRunStatus, subagentTree, type SubagentBlock } from "@/core";
import { Txt } from "@/shared/ui/Txt";
import type { AgentMessage } from "@/shared/workspace";

import { hasSteps } from "../../steps";
import { AnswerText } from "../AnswerBlocks";
import { Asked } from "../Asked";
import { HelperCard } from "../HelperCard";
import { Steps } from "../Steps";
import { Parts } from "./Part";

export function HelperLook({ block, message }: { block: SubagentBlock; message: AgentMessage }) {
  const { t } = useTranslation();
  const { timeline, running } = message;
  const status = subagentRunStatus(block, timeline, running);
  const going = status === "running";
  const inside = subagentTree(timeline).childrenOf(block);
  const asked = block.prompt || block.description;
  const parts = block.blocks.filter((part) =>
    part.kind === "thinking" ? hasSteps(part) : part.text.trim() !== "",
  );
  const { startedAt, endedAt } = block;
  const took =
    going || startedAt === undefined || endedAt === undefined
      ? null
      : formatWorkedDuration(endedAt - startedAt);
  return (
    <Parts>
      {status ? (
        <Txt color="muted" accessibilityLiveRegion="polite">
          {[t(`helper.${status}`), took].filter(Boolean).join(", ")}
        </Txt>
      ) : null}
      {asked ? <Asked text={asked} /> : null}
      {inside.map((child) => (
        <HelperCard key={child.id} block={child} timeline={timeline} running={running} />
      ))}
      {parts.map((part) =>
        part.kind === "thinking" ? (
          <Steps
            key={part.id}
            block={part}
            going={going}
            open={parts.filter(({ kind }) => kind === "thinking").length === 1}
          />
        ) : (
          <AnswerText key={part.id} text={part.text} running={going} />
        ),
      )}
    </Parts>
  );
}
