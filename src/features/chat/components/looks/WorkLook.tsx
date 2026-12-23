/** All that an agent did on its way to an answer, in its order: its steps, what it said meanwhile and whom it called. */
import { splitWorkedBlocks } from "@/core";
import type { AgentMessage } from "@/shared/workspace";

import { drawnBlocks } from "../../answer";
import { StoryBlocks } from "../AnswerBlocks";
import { Parts } from "./Part";

export function WorkLook({ message: { timeline, running } }: { message: AgentMessage }) {
  const blocks = drawnBlocks(timeline, running);
  const steps = splitWorkedBlocks(blocks, true)?.steps ?? [];
  return (
    <Parts>
      <StoryBlocks
        blocks={steps.map((index) => blocks[index])}
        timeline={timeline}
        running={running}
      />
    </Parts>
  );
}
