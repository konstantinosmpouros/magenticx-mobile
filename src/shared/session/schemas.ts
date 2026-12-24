/** What the bridge answers about a session. Everything from the network passes through here first. */
import { z } from "zod";

export const UserSchema = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string().nullish(),
  /** When they last put up a photo of their own. Without it there is none. */
  avatarUpdatedAt: z.string().nullish(),
});

/** `AppSessionResponse` of the bridge. */
export const SessionAnswerSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number(),
  user: UserSchema,
  /** The account is about to be deleted: it can do nothing but take that back, on the platform. */
  pendingDeletion: z.unknown().nullish(),
});

export type SessionAnswer = z.infer<typeof SessionAnswerSchema>;
export type User = z.infer<typeof UserSchema>;

/** `GET /auth/session`: the person as the platform knows them now. */
export const SessionCheckSchema = z.object({ user: UserSchema });

/** The session as this phone keeps it. */
export const KeptSessionSchema = z.object({
  /** The way the person signed in, by the platform's name for it. */
  provider: z.string(),
  user: UserSchema,
  access: z.string().min(1),
  /** When the access token ends, in ms. */
  accessUntil: z.number(),
  refresh: z.string().min(1),
});

export type KeptSession = z.infer<typeof KeptSessionSchema>;

/** `GET /auth/config`: the ways to sign in that this platform offers. */
export const AuthConfigSchema = z.object({
  providers: z.array(z.object({ id: z.string(), brand: z.string().nullish() })),
});
