/**
 * How long an agent thinks before it answers. Which levels there are is a matter of the
 * model it runs on. The one the person chose is kept on the phone, for each agent.
 */
import { useEffect } from "react";
import { create } from "zustand";

import { getAgentModelChoice, getProviderModels, resolveEffort, type EffortLevel } from "@/core";
import { usePreferences } from "@/shared/preferences";
import { useSession } from "@/shared/session";

/** Models and providers are changed on the computer, now and then. */
const FRESH_MS = 5 * 60_000;

type Known = { at: number; levels: readonly EffortLevel[]; usual: EffortLevel | null };
const NONE: readonly EffortLevel[] = [];

/** By person and agent. */
const useKnown = create<{ known: Record<string, Known> }>()(() => ({ known: {} }));

async function bring(userId: string, agentId: string): Promise<Known> {
  const key = `${userId} ${agentId}`;
  const before = useKnown.getState().known[key];
  if (before && Date.now() - before.at < FRESH_MS) return before;
  const [{ slots }, groups] = await Promise.all([
    getAgentModelChoice(userId, agentId),
    getProviderModels(userId),
  ]);
  const spec = (slots.find(({ slot }) => slot === "main") ?? slots[0])?.effectiveSpec;
  const model = groups.flatMap(({ models }) => models).find((item) => item.spec === spec);
  const now: Known = {
    at: Date.now(),
    levels: model?.effortLevels ?? NONE,
    usual: model?.defaultEffort ?? null,
  };
  useKnown.setState(({ known }) => ({ known: { ...known, [key]: now } }));
  return now;
}

/** What goes with a message: only what the person chose, and only while the model still has it. */
export async function effortFor(userId: string, agentId: string): Promise<EffortLevel | undefined> {
  const picked = usePreferences.getState().efforts[agentId];
  if (!picked) return undefined;
  const levels = await bring(userId, agentId).then(
    (known) => known.levels,
    () => NONE,
  );
  return levels.includes(picked) ? picked : undefined;
}

/** For the place it is chosen in. No levels: there is nothing to choose, or it is not known yet. */
export function useEffort(agentId: string) {
  const userId = useSession(({ user }) => user?.id);
  const { levels, usual } = useKnown(({ known }) => known[`${userId} ${agentId}`]) ?? {
    levels: NONE,
    usual: null,
  };
  const picked = usePreferences(({ efforts }) => efforts[agentId]) ?? null;
  useEffect(() => {
    if (userId && agentId) void bring(userId, agentId).catch(() => undefined);
  }, [userId, agentId]);
  const choose = (level: EffortLevel) => {
    const { efforts, change } = usePreferences.getState();
    change({ efforts: { ...efforts, [agentId]: level } });
  };
  return { levels, level: resolveEffort(levels, usual, picked), choose };
}
