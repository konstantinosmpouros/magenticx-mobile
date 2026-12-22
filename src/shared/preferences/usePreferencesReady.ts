/** True once the choices of the last time have been read, so the first screen is already in the right theme and language. */
import { useSyncExternalStore } from "react";

import { usePreferences } from "./usePreferences";

export function usePreferencesReady(): boolean {
  return useSyncExternalStore(
    usePreferences.persist.onFinishHydration,
    usePreferences.persist.hasHydrated,
    () => false,
  );
}
