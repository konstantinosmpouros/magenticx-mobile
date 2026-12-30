/** A finished stretch of work as its line: how long it took, and what was done in it, counted. */
import { use } from "react";
import { useTranslation } from "react-i18next";

import type { RunTimeline } from "@/core";

import { ServerNames } from "../hooks/useServers";
import { stretchTitle, type Stretch } from "../worked";
import { WorkLine } from "./WorkLine";

export function StretchLine({ stretch, timeline }: { stretch: Stretch; timeline: RunTimeline }) {
  const { t } = useTranslation();
  const serverOf = use(ServerNames);
  const { title, did } = stretchTitle(stretch, timeline, { t, serverOf });
  return <WorkLine id={stretch.id} label={did ? `${title} · ${did}` : title} />;
}
