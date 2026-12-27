/** The commands an agent can run with a message, as the platform lists them. */
import { useEffect } from "react";
import { create } from "zustand";

import { getAgentCommands, type SlashCommand } from "@/core";
import { useSession } from "@/shared/session";

import { SIDE } from "./names";

/** They change with the person's settings on the web, so seldom. */
const FRESH_MS = 60_000;

type Listed = { at: number; commands: SlashCommand[] };
const NONE: SlashCommand[] = [];

/** By person and agent. */
const useCatalogue = create<{ lists: Record<string, Listed> }>()(() => ({ lists: {} }));

async function bring(userId: string, agentId: string): Promise<void> {
  const key = `${userId} ${agentId}`;
  const before = useCatalogue.getState().lists[key];
  if (before && Date.now() - before.at < FRESH_MS) return;
  const commands = await getAgentCommands(userId, agentId);
  useCatalogue.setState(({ lists }) => ({
    lists: {
      ...lists,
      [key]: {
        at: Date.now(),
        // The other actions of the web's own screens have their own places here.
        commands: commands.filter(({ name, kind }) => kind !== "action" || name === SIDE),
      },
    },
  }));
}

export function useCommands(agentId: string): SlashCommand[] {
  const userId = useSession(({ user }) => user?.id);
  const key = `${userId} ${agentId}`;
  const listed = useCatalogue(({ lists }) => lists[key]);
  useEffect(() => {
    // Without them the message is only words. They are asked again the next time.
    if (userId && agentId) void bring(userId, agentId).catch(() => undefined);
  }, [userId, agentId]);
  return listed?.commands ?? NONE;
}
