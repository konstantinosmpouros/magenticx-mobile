/** Why speaking to the app did not work, in the words the screens have for it. */
import { ApiError, OfflineError } from "@/shared/session";

export type VoiceProblem = "microphone" | "offline" | "provider" | "unheard" | "failed";

/** What went wrong while the platform was writing down what was said. */
export function hearingProblem(error: unknown): VoiceProblem {
  if (error instanceof OfflineError) return "offline";
  return error instanceof ApiError && error.code?.startsWith("provider_") ? "provider" : "unheard";
}
