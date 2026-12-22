/**
 * Signing in with the platform, through the phone's own browser (RFC 8252).
 *
 * The browser brings back a one-time code. On its way it can be seen by others,
 * so it is worth nothing without the verifier: a random value that stays in the
 * app, whose hash the bridge got at the start (PKCE).
 */
import { isRunningInExpoGo } from "expo";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import { z } from "zod";

import { AUTH_BASE_PATH } from "@/core";
import { readEnv } from "@/shared/config/env";
import {
  ApiError,
  ask,
  AuthConfigSchema,
  OfflineError,
  SessionAnswerSchema,
  useSession,
} from "@/shared/session";

import { attempts, openSignIn, returnedAddress } from "./browser";
import type { Provider } from "./components/ProviderMark";

export type SignInResult =
  | "signedIn"
  /** The person closed the browser. */
  | "cancelled"
  /** The account exists and may not use magenticX. */
  | "denied"
  /** The account is about to be deleted. */
  | "closing"
  | "offline"
  | "failed";

/** The app as the bridge knows it, and the address each one is opened with (`APP_SIGN_IN_RETURNS`). */
type AppName = "dev" | "expo-go" | "web";
const RETURNS: Record<AppName, string> = {
  dev: "magenticx-dev://sign-in",
  "expo-go": "exp://127.0.0.1:8081/--/sign-in",
  web: "http://localhost:8081/sign-in",
};

function appName(): AppName {
  if (Platform.OS === "web") return "web";
  // Not `Constants.executionEnvironment`: Expo Go 58 answers "bare" there on Android.
  return isRunningInExpoGo() ? "expo-go" : "dev";
}

const VERIFIER = "sign-in.verifier";
const PROVIDER = "sign-in.provider";

const urlSafe = (base64: string) =>
  base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** 32 random bytes, as the 64 hex letters PKCE allows. */
function newVerifier(): string {
  return Array.from(Crypto.getRandomBytes(32), (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

async function challengeOf(verifier: string): Promise<string> {
  const { SHA256 } = Crypto.CryptoDigestAlgorithm;
  const encoding = Crypto.CryptoEncoding.BASE64;
  return urlSafe(await Crypto.digestStringAsync(SHA256, verifier, { encoding }));
}

/** Sign in with one of the two ways on the screen. Never throws. */
export async function signInWith(brand: Provider): Promise<SignInResult> {
  return answered(async () => {
    // Asked first, so that a phone without a network hears it here and not from an empty browser.
    const { providers } = await ask(AuthConfigSchema, `${AUTH_BASE_PATH}/config`);
    const provider = providers.find((offered) => offered.brand === brand);
    if (!provider) return "failed";

    const verifier = newVerifier();
    attempts.set(VERIFIER, verifier);
    attempts.set(PROVIDER, brand);
    const app = appName();
    const query = `provider=${encodeURIComponent(provider.id)}&app=${app}&challenge=${await challengeOf(verifier)}`;
    const address = await openSignIn(
      `${readEnv().apiUrl}${AUTH_BASE_PATH}/oidc/login?${query}`,
      RETURNS[app],
    );
    return address ? finish(address) : "cancelled";
  });
}

/** Finish a sign-in this page left for, or `null` when there is none. */
export function resumeSignIn(): Promise<SignInResult> | null {
  const address = returnedAddress();
  return address ? answered(() => finish(address)) : null;
}

const ReturnSchema = z.object({
  code: z.string().optional(),
  error: z.string().optional(),
});

/** Trade the code in the address for a session. An address nobody here waits for changes nothing. */
async function finish(address: string): Promise<SignInResult> {
  const verifier = attempts.get(VERIFIER);
  const brand = attempts.get(PROVIDER);
  attempts.delete(VERIFIER);
  attempts.delete(PROVIDER);
  const { code, error } = ReturnSchema.parse(
    Object.fromEntries(new URL(address).searchParams.entries()),
  );
  if (error) return error === "denied" || error === "disabled" ? "denied" : "failed";
  if (!code || !verifier || !brand) return "failed";
  const answer = await ask(SessionAnswerSchema, `${AUTH_BASE_PATH}/app/token`, {
    method: "POST",
    body: { code, verifier },
  });
  if (answer.pendingDeletion) return "closing";
  await useSession.getState().admit(answer, brand);
  return "signedIn";
}

async function answered(work: () => Promise<SignInResult>): Promise<SignInResult> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof OfflineError) return "offline";
    if (error instanceof ApiError && error.status === 403) return "denied";
    return "failed";
  }
}
