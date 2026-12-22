/**
 * Signing in with the platform.
 *
 * A stand-in for now: it waits as long as a browser would and says yes. The real
 * one opens the phone's browser and trades the code it brings back for a session
 * (docs/architecture/platform-contract.md § Sign-in). The screen already handles
 * every answer.
 */
import type { Provider } from "./components/ProviderMark";

export type SignInResult =
  | "signedIn"
  /** The person closed the browser. */
  | "cancelled"
  /** The account exists and may not use magenticX. */
  | "denied"
  | "offline"
  | "failed";

const BROWSER_MS = 1600;

export function signInWith(_provider: Provider): Promise<SignInResult> {
  return new Promise((resolve) => setTimeout(() => resolve("signedIn"), BROWSER_MS));
}
