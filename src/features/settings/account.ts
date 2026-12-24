/** Who the person is on the platform, and the ways they get in. */
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { z } from "zod";

import {
  ACCOUNT_BASE_PATH,
  AUTH_BASE_PATH,
  requestJson,
  requestVoid,
  SignInMethodsSchema,
  type SignInMethods,
} from "@/core";
import { authorized, useSession, UserSchema } from "@/shared/session";
import { attempt, type SendProblem } from "@/shared/workspace";

import { held } from "./held";

/** More than the session keeps on the phone. */
const ProfileSchema = z.object({
  user: UserSchema.extend({
    email: z.string().nullish(),
    preferredName: z.string().nullish(),
    createdAt: z.string().nullish(),
    lastLoginAt: z.string().nullish(),
  }),
});
export const profile = held(
  "profile",
  async () => (await requestJson(`${AUTH_BASE_PATH}/session`, { schema: ProfileSchema })).user,
);
export const signInMethods = held("signInMethods", () =>
  requestJson<SignInMethods>(`${AUTH_BASE_PATH}/identities`, { schema: SignInMethodsSchema }),
);

/** The platform's own limit. */
export const LONGEST_NAME = 64;
const pathOf = (userId: string, what: "profile" | "avatar") =>
  `${ACCOUNT_BASE_PATH}/${encodeURIComponent(userId)}/${what}`;

/** Every face and name in the app follows. */
async function amend(change: (userId: string) => Promise<unknown>) {
  const { problem } = await attempt(async (userId) => {
    await useSession.getState().amend(UserSchema.parse(await change(userId)));
    return true;
  });
  if (!problem) void profile.bring();
  return problem;
}

/** Without a name, the one the person signs in with. */
export const changeName = (name: string): Promise<SendProblem | undefined> =>
  amend((userId) =>
    requestJson(pathOf(userId, "profile"), {
      method: "PATCH",
      body: { displayName: name.trim() || null },
    }),
  );

export const removePhoto = (): Promise<SendProblem | undefined> =>
  amend((userId) => requestJson(pathOf(userId, "avatar"), { method: "DELETE" }));

/** One of the phone's photos, cut to a square by the person. False when it did not become theirs. */
export async function changePhoto(): Promise<boolean | "cancelled"> {
  const { assets } = await ImagePicker.launchImageLibraryAsync({
    ...{ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 },
  });
  const photo = assets?.[0];
  if (!photo) return "cancelled";
  const problem = await amend(async (userId) => {
    const form = new FormData();
    const type = photo.mimeType ?? "image/jpeg";
    const part = { name: "photo", type, bytes: () => new File(photo.uri).bytes() };
    form.append("photo", part as unknown as Blob);
    return (await authorized(pathOf(userId, "avatar"), { method: "PUT", form })).json();
  });
  return problem === undefined;
}

export async function removeMethod(id: string): Promise<SendProblem | undefined> {
  const { problem } = await attempt((userId) =>
    requestVoid(`${AUTH_BASE_PATH}/identities/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).then(() => userId),
  );
  if (!problem) void signInMethods.bring();
  return problem;
}

/** Every phone and computer. This one leaves too, once the platform has said yes. */
export async function signOutEverywhere(): Promise<SendProblem | undefined> {
  const { problem } = await attempt(() =>
    requestVoid(`${AUTH_BASE_PATH}/sessions/revoke-all`, { method: "POST" }),
  );
  if (!problem) await useSession.getState().leave();
  return problem;
}
