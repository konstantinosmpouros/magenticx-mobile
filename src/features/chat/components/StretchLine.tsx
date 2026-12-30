/** A finished stretch of work as its line: how long it took, and what was done in it, counted. */
import { use } from "react";
import { useTranslation } from "react-i18next";

import type { RunTimeline } from "@/core";
import { useTasks } from "@/shared/workspace";

import { ServerNames } from "../hooks/useServers";
import { usePlace } from "../look";
import { longestTask, stretchTitle, type Stretch } from "../worked";
import { WorkLine } from "./WorkLine";

export function StretchLine({ stretch, timeline }: { stretch: Stretch; timeline: RunTimeline }) {
  const { t } = useTranslation();
  const serverOf = use(ServerNames);
  const { conversationId } = usePlace();
  const background = useTasks(({ trees }) => longestTask(stretch, trees[conversationId]?.tasks));
  const { title, did } = stretchTitle(stretch, timeline, background, { t, serverOf });
  return <WorkLine id={stretch.id} label={did ? `${title} · ${did}` : title} />;
}
