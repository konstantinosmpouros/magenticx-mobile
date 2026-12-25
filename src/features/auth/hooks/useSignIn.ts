/** The steps of signing in: ready, waiting for the browser, in, or what went wrong. */
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";

import { useSession } from "@/shared/session";

import { resumeSignIn, signInWith, type SignInResult } from "../api";
import type { Provider } from "@/shared/ui/ProviderMark";

export type SignInPhase = "ready" | "waiting" | Exclude<SignInResult, "cancelled">;

/** Long enough to see the pet glad, and then the magnet close around it. */
const GLAD_MS = 900;
const CLICK_MS = 1350;
const WELCOME_MS = 2100;

export function useSignIn() {
  // The web build comes back from the browser as a new page, in the middle of a sign-in.
  const [resumed] = useState(resumeSignIn);
  const [phase, setPhase] = useState<SignInPhase>(resumed ? "waiting" : "ready");
  const [caught, setCaught] = useState(false);
  const open = useSession((session) => session.open);

  // Closing the browser is a choice, not an error: back to where it was.
  const settle = (result: SignInResult) => setPhase(result === "cancelled" ? "ready" : result);

  useEffect(() => {
    void resumed?.then(settle);
  }, [resumed]);
  useEffect(() => {
    if (phase !== "signedIn") return;
    const close = setTimeout(() => setCaught(true), GLAD_MS);
    const click = setTimeout(
      () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined),
      CLICK_MS,
    );
    const enter = setTimeout(open, WELCOME_MS);
    return () => {
      clearTimeout(close);
      clearTimeout(click);
      clearTimeout(enter);
    };
  }, [phase, open]);

  const start = async (provider: Provider) => {
    setPhase("waiting");
    settle(await signInWith(provider));
  };
  return { phase, caught, start };
}
