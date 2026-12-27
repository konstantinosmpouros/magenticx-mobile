/** How a command is named and drawn. The platform's own ones have words here, in the app's languages. */
import type { TFunction } from "i18next";

import type { SlashCommand } from "@/core";
import type { IconName } from "@/shared/ui/Icon";

import { DEEP_RESEARCH, RESEARCH, SIDE, WORKFLOW } from "./names";

/** The ones with a name and a mark of their own. Any other is called as it is written. */
const NAMED: Record<
  string,
  { key: "research" | "deep" | "workflow" | "side"; icon: IconName } | undefined
> = {
  [RESEARCH]: { key: "research", icon: "find" },
  [DEEP_RESEARCH]: { key: "deep", icon: "telescope" },
  [WORKFLOW]: { key: "workflow", icon: "workflow" },
  [SIDE]: { key: "side", icon: "commentReply" },
};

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
