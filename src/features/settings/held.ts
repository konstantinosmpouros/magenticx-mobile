/**
 * What the platform holds for the settings. A page shows it as it was last known, and asks
 * again each time it opens and each time the person comes back to the app: some of it is
 * changed in the browser.
 */
import { useEffect } from "react";
import { AppState } from "react-native";
import { create } from "zustand";

import { useSession } from "@/shared/session";
import { attempt, type Loading } from "@/shared/workspace";

type Kept = { userId: string; state: Loading; value?: unknown };
const useKept = create<Record<string, Kept>>()(() => ({}));

export type Held<T> = {
  name: string;
  bring: () => Promise<void>;
  now: () => T | undefined;
  /** Shown at once. Nothing happens while there is nothing to change. */
  change: (edit: (value: T) => T) => void;
};

export function held<T>(name: string, load: (userId: string) => Promise<T>): Held<T> {
  const person = () => useSession.getState().user?.id;
  const mine = () => {
    const kept = useKept.getState()[name];
    return kept?.userId === person() ? kept : undefined;
  };
  const put = (kept: Kept) => useKept.setState({ [name]: kept });
  /** An answer asked for before a change is older than the change. */
  let changes = 0;
  return {
    name,
    now: () => mine()?.value as T | undefined,
    change: (edit) => {
      const kept = mine();
      if (kept?.state !== "ready") return;
      changes += 1;
      put({ ...kept, value: edit(kept.value as T) });
    },
    bring: async () => {
      const userId = person();
      if (!userId) return;
      if (mine()?.state !== "ready") put({ userId, state: "loading" });
      const before = changes;
      const { done, problem } = await attempt(load);
      if (person() !== userId || changes !== before) return;
      if (done !== undefined) put({ userId, state: "ready", value: done });
      else if (mine()?.state !== "ready")
        put({ userId, state: problem === "offline" ? "offline" : "failed" });
    },
  };
}

export function useHeld<T>(thing: Held<T>): { value?: T; state: Loading } {
  const userId = useSession((session) => session.user?.id);
  const kept = useKept((all) => all[thing.name]);
  useEffect(() => {
    void thing.bring();
    const back = AppState.addEventListener("change", (state) => {
      if (state === "active") void thing.bring();
    });
    return () => back.remove();
  }, [thing, userId]);
  if (!kept || kept.userId !== userId) return { state: "loading" };
  return { value: kept.value as T | undefined, state: kept.state };
}
