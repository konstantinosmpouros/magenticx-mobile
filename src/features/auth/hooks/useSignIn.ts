/** The steps of signing in: ready, waiting for the browser, in, or what went wrong. Or in without an account. */
import { useEffect, useState } from "react";

import { startDemo } from "@/shared/demo";
import { useSession } from "@/shared/session";
import { GONE_MS } from "@/shared/ui/arrival";

import { resumeSignIn, signInWith, type SignInResult } from "../api";
import type { Provider } from "@/shared/ui/ProviderMark";

export type SignInPhase = "ready" | "waiting" | "visiting" | Exclude<SignInResult, "cancelled">;

/** Long enough to see the pet glad. Then the words go, and home comes in where they left. */
const GLAD_MS = 900;
const HOME_MS = GLAD_MS + GONE_MS;

export function useSignIn() {
  // The web build comes back from the browser as a new page, in the middle of a sign-in.
  const [resumed] = useState(resumeSignIn);
  const [phase, setPhase] = useState<SignInPhase>(resumed ? "waiting" : "ready");
  const [leaving, setLeaving] = useState(false);
  const open = useSession((session) => session.open);

  // Closing the browser is a choice, not an error: back to where it was.
  const settle = (result: SignInResult) => setPhase(result === "cancelled" ? "ready" : result);

  useEffect(() => {
    void resumed?.then(settle);
  }, [resumed]);
  useEffect(() => {
    if (phase !== "signedIn" && phase !== "visiting") return;
    const leave = setTimeout(() => setLeaving(true), GLAD_MS);
    const enter = setTimeout(phase === "visiting" ? startDemo : open, HOME_MS);
    return () => {
      clearTimeout(leave);
      clearTimeout(enter);
    };
  }, [phase, open]);

  const start = async (provider: Provider) => {
    setPhase("waiting");
    settle(await signInWith(provider));
  };
  return { phase, leaving, start, look: () => setPhase("visiting") };
}
