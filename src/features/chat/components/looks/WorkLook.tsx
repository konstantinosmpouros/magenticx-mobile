/** What an agent did in one stretch of its work, in its order: its steps, and whom it called. */
import type { AgentMessage } from "@/shared/workspace";

import type { Stretch } from "../../worked";
import { StoryBlocks } from "../AnswerBlocks";
import { Parts } from "./Part";

type WorkLookProps = { message: AgentMessage; stretch: Stretch };

export function WorkLook({ message: { timeline, running }, stretch }: WorkLookProps) {
  return (
    <Parts>
      <StoryBlocks blocks={stretch.blocks} bare timeline={timeline} running={running} />
    </Parts>
  );
}
