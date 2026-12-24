/** What fills a context window: its parts in three groups, and each as a share of the whole window. */
import type { ContextPart, ContextPartName, RunContextUsage } from "@/core";

export type GroupName = "system" | "tools" | "messages";
const GROUPS: Record<GroupName, ContextPartName[]> = {
  system: ["instructions", "platform", "personalization", "memory", "skills"],
  tools: ["tools", "mcp", "subagents"],
  messages: ["messages", "replies", "tool_results", "summary"],
};

export type Group = {
  name: GroupName;
  share: number;
  parts: { name: ContextPartName; share: number }[];
};

const sum = (parts: ContextPart[]) => parts.reduce((all, { tokens }) => all + tokens, 0);

/** Shares are 0..1. When the size of the window is not known they are of what is in it. */
export function groupsOf({ breakdown = [], window }: RunContextUsage): Group[] {
  const whole = window || sum(breakdown);
  return (Object.keys(GROUPS) as GroupName[]).flatMap((name) => {
    const own = breakdown.filter(({ part, tokens }) => tokens > 0 && GROUPS[name].includes(part));
    if (own.length === 0) return [];
    return {
      name,
      share: sum(own) / whole,
      parts: own.map(({ part, tokens }) => ({ name: part, share: tokens / whole })),
    };
  });
}

/** 0.34 as "34%", 0.023 as "2.3%", and a trace as "<0.1%", as the language writes them. */
export function percent(share: number, language: string): string {
  const write = (value: number, digits: number) =>
    new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: digits }).format(
      value,
    );
  if (share > 0 && share < 0.001) return `<${write(0.001, 1)}`;
  return write(share, share < 0.1 ? 1 : 0);
}
