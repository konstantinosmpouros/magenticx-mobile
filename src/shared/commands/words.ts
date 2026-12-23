/** How a command is named and drawn. The platform's own ones have words here, in the app's languages. */
import type { TFunction } from "i18next";

import { RESEARCH_COMMANDS, WORKFLOW_COMMAND, type SlashCommand } from "@/core";
import type { IconName } from "@/shared/ui/Icon";

/** The ones with a name and a mark of their own. Any other is called as it is written. */
const NAMED = {
  [RESEARCH_COMMANDS.research]: { key: "research", icon: "find" },
  [RESEARCH_COMMANDS.deep]: { key: "deep", icon: "telescope" },
  [WORKFLOW_COMMAND]: { key: "workflow", icon: "workflow" },
} as const satisfies Record<string, { key: string; icon: IconName }>;

export type CommandLook = { icon?: IconName; label: string };

export function lookOf(name: string, t: TFunction): CommandLook {
  const named = Object.hasOwn(NAMED, name) ? NAMED[name] : undefined;
  return named ? { icon: named.icon, label: t(`commands.${named.key}`) } : { label: `/${name}` };
}

/** What it does. */
export const aboutOf = ({ name, source, description }: SlashCommand, t: TFunction): string =>
  source === "builtin" ? t(`commands.about.${name}`, { defaultValue: description }) : description;

/** Why it cannot run now, in the words of whoever knows. */
export const refusalOf = (
  { unavailableCode, unavailableReason }: SlashCommand,
  t: TFunction,
): string =>
  unavailableCode === "web_search"
    ? t("commands.needsWeb")
    : (unavailableReason ?? t("commands.notNow"));
