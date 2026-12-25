/**
 * Who is signed in, and the tokens that prove it.
 *
 * The access token lasts hours and goes with every request. The refresh token
 * lasts days and only buys the next pair, once: showing an old one again looks
 * like theft to the bridge, which then ends the session. So there is never more
 * than one renewal at a time, and a new pair is kept before it is used.
 */
import { File } from "expo-file-system";
import { create } from "zustand";

import { AUTH_BASE_PATH, carryRequestsWith } from "@/core";
import { readEnv } from "@/shared/config/env";

import { ApiError, ask, OfflineError, send, type RequestOptions } from "./http";
import {
  SessionAnswerSchema,
  SessionCheckSchema,
  type KeptSession,
  type SessionAnswer,
  type User,
} from "./schemas";
import { clearVault, readVault, writeVault } from "./vault";

/** Answers in the platform's place, for a guest. */
export type StandIn = (path: string, options: Omit<RequestOptions, "token">) => Promise<Response>;

type SessionState = {
  /** `restoring` until the vault has been read, at the start. */
  status: "restoring" | "signedOut" | "signedIn";
  user: User | null;
  provider: string | null;
  /** Somebody without an account who looks around. Nothing they do leaves the phone. */
  guest: boolean;
  /** Bring back the session of the last time. */
  restore: () => Promise<void>;
  /** Keep the session of a sign-in that just ended. The app opens for it with `open`. */
  admit: (answer: SessionAnswer, provider: string) => Promise<void>;
  /** Let in whoever was admitted, once they have seen the welcome. */
  open: () => void;
  /** Let in a guest. It is never kept: the next start begins at the sign-in. */
  visit: (user: User, answers: StandIn) => void;
  /** The person changed their name or their photo. */
  amend: (user: User) => Promise<void>;
  /** Sign out: here at once, on the platform as soon as it hears of it. */
  leave: () => Promise<void>;
};

/** What the person is called: the name they chose, or the one they sign in with. */
export const nameOf = ({ user }: Pick<SessionState, "user">): string =>
  user?.displayName ?? user?.username ?? "";

const NOBODY = { status: "signedOut", user: null, provider: null, guest: false } as const;
/** A token this close to its end is as good as over. */
const MARGIN_MS = 60_000;

let kept: KeptSession | null = null;
/** While there is one, no request of the app reaches the network. */
let standIn: StandIn | null = null;
let renewing: Promise<string> | null = null;

export const useSession = create<SessionState>()((set, get) => ({
  status: "restoring",
  user: null,
  provider: null,
  guest: false,
  restore: async () => {
    kept = await readVault();
    if (!kept) return set(NOBODY);
    get().open();
    // It may have been ended from another device. Without a network the person stays in.
    await check().catch(() => undefined);
  },
  admit: keep,
  open: () => {
    if (!kept) return;
    standIn = null;
    set({ status: "signedIn", user: kept.user, provider: kept.provider, guest: false });
  },
  visit: (user, answers) => {
    standIn = answers;
    set({ status: "signedIn", user, provider: null, guest: true });
  },
  amend: recognise,
  leave: async () => {
    const token = kept?.refresh;
    await forget();
    if (token) await send(`${AUTH_BASE_PATH}/logout`, { method: "POST", token }).catch(() => {});
  },
}));

async function keep(answer: SessionAnswer, provider: string): Promise<void> {
  kept = {
    provider,
    user: answer.user,
    access: answer.access_token,
    accessUntil: Date.now() + answer.expires_in * 1000,
    refresh: answer.refresh_token,
  };
  await writeVault(kept);
}

/** Whether the session still counts, and who the person is by now: a name or a photo may have changed. */
async function check(): Promise<void> {
  const response = await authorized(`${AUTH_BASE_PATH}/session`);
  await recognise(SessionCheckSchema.parse(await response.json()).user);
}

async function recognise(user: User): Promise<void> {
  // Signed out, or someone else signed in, while the answer was on its way.
  if (kept?.user.id !== user.id) return;
  kept = { ...kept, user };
  useSession.setState({ user });
  await writeVault(kept);
}

async function forget(): Promise<void> {
  kept = null;
  standIn = null;
  useSession.setState(NOBODY);
  await clearVault();
}

/** A request as the person who is signed in. Renews the session when it has to, and ends it when it is over. */
export async function authorized(
  path: string,
  options: Omit<RequestOptions, "token"> = {},
): Promise<Response> {
  if (standIn) return standIn(path, options);
  const token = await freshToken();
  try {
    return await send(path, { ...options, token });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    return send(path, { ...options, token: await renew() });
  }
}

async function freshToken(): Promise<string> {
  if (!kept || standIn) throw new ApiError(401);
  return kept.accessUntil - MARGIN_MS > Date.now() ? kept.access : renew();
}

/** A file written to the phone as it comes, however long that takes: it may be too large to hold. */
export async function download(path: string, to: File): Promise<void> {
  const headers = { Authorization: `Bearer ${await freshToken()}` };
  await File.downloadFileAsync(readEnv().apiUrl + path, to, { headers, idempotent: true });
}

// The platform's own calls, copied into the core, go out as this person too.
carryRequestsWith(authorized);

/** The next access token. Requests that need it at the same moment share one renewal. */
function renew(): Promise<string> {
  renewing ??= renewOnce().finally(() => {
    renewing = null;
  });
  return renewing;
}

async function renewOnce(): Promise<string> {
  const session = kept;
  if (!session) throw new ApiError(401);
  const next = () =>
    ask(SessionAnswerSchema, `${AUTH_BASE_PATH}/app/refresh`, {
      method: "POST",
      token: session.refresh,
    });
  try {
    const answer = await next().catch((error: unknown) => {
      // The answer may have been lost on its way back. The old token still counts for half a minute.
      if (error instanceof OfflineError) return next();
      throw error;
    });
    // Signed out while it was on its way: the new pair is nobody's.
    if (kept !== session) throw new ApiError(401);
    await keep(answer, session.provider);
    useSession.setState({ user: answer.user });
    return answer.access_token;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && kept === session) await forget();
    throw error;
  }
}
