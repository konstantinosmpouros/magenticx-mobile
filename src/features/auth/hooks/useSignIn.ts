/** The steps of signing in: asleep, waiting for the browser, in, or what went wrong. */
import { useEffect, useState } from "react";

import { signInWith, type SignInResult } from "../api";
import type { Provider } from "../components/ProviderMark";
import { useSession } from "./useSession";

export type SignInPhase = "asleep" | "waiting" | Exclude<SignInResult, "cancelled">;

/** Long enough to see the pet awake and glad. */
const WELCOME_MS = 1100;

export function useSignIn() {
  const [phase, setPhase] = useState<SignInPhase>("asleep");
  const enter = useSession((session) => session.enter);

  useEffect(() => {
    if (phase !== "signedIn") return;
    const timer = setTimeout(enter, WELCOME_MS);
    return () => clearTimeout(timer);
  }, [phase, enter]);

  const start = async (provider: Provider) => {
    setPhase("waiting");
    try {
      const result = await signInWith(provider);
      // Closing the browser is a choice, not an error: back to where it was.
      setPhase(result === "cancelled" ? "asleep" : result);
    } catch {
      setPhase("failed");
    }
  };
  return { phase, start };
}
