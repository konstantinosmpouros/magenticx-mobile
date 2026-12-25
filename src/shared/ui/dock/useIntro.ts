/** The start of the app: the splash screen's logo stands for a moment, and then becomes what the first screen shows. */
import { useEffect } from "react";
import { useReducedMotion } from "react-native-reanimated";

import { useArrival } from "@/shared/ui/arrival";

/** Enough to be seen as the same logo. Longer would be a stop. */
const LOGO_MS = 120;

/** True while the logo stands. `ready`: the first screen has said what the dock shows. */
export function useIntro(ready: boolean): boolean {
  const still = useReducedMotion();
  const alone = useArrival((arrival) => arrival.stage === "logo");
  const reach = useArrival((arrival) => arrival.reach);
  useEffect(() => {
    if (!alone || !ready) return;
    const timer = setTimeout(() => reach(still ? "here" : "flow"), still ? 0 : LOGO_MS);
    return () => clearTimeout(timer);
  }, [alone, ready, still, reach]);
  return alone;
}
