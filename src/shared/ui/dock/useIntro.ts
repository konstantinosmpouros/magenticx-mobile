/**
 * The way into the app: the logo of the splash screen comes alive.
 *
 * Its ball becomes the pet and its magnet falls to the bottom of the screen, where
 * it opens into what the first screen holds. At sign-in it lies there closed for a
 * moment first, so the pet can spring out of it. Once per start of the app.
 */
import { useEffect, useState } from "react";
import { useReducedMotion } from "react-native-reanimated";

import type { DockShape } from "./geometry";

type Stage = "mark" | "bar";

/** Long enough to be seen after the splash screen, short enough to never wait for it. */
const STAGE_MS: Record<Stage, number> = { mark: 280, bar: 620 };

/** What the dock shows instead of `shape`, the first screen's own, or null when the intro is over. */
export function useIntro(shape: DockShape | undefined): Stage | null {
  const still = useReducedMotion();
  const [stage, setStage] = useState<Stage | null>(still ? null : "mark");
  const waits = shape === undefined;
  const falls = shape === "play";

  useEffect(() => {
    if (waits || stage === null) return;
    const next = stage === "mark" && falls ? "bar" : null;
    const timer = setTimeout(() => setStage(next), STAGE_MS[stage]);
    return () => clearTimeout(timer);
  }, [waits, falls, stage]);
  return stage;
}
