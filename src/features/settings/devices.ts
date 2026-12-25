/** Where the person is signed in, and signing one of those places out. */
import { z } from "zod";

import { AUTH_BASE_PATH, requestJson, requestVoid } from "@/core";
import { ApiError } from "@/shared/session";
import { attempt, type SendProblem } from "@/shared/workspace";

import { held } from "./held";

const DeviceSchema = z.object({
  id: z.string(),
  kind: z.enum(["web", "app"]),
  /** The phone's model, from the app. */
  device: z.string().nullish(),
  system: z.string().nullish(),
  browser: z.string().nullish(),
  current: z.boolean(),
  lastSeenAt: z.string(),
});
export type Device = z.infer<typeof DeviceSchema>;

const DevicesSchema = z.object({ sessions: z.array(DeviceSchema) });

export const devices = held(
  "devices",
  async () => (await requestJson(`${AUTH_BASE_PATH}/sessions`, { schema: DevicesSchema })).sessions,
);

/** One other device. This one leaves by signing out. */
export async function signOutDevice(id: string): Promise<SendProblem | undefined> {
  const { problem } = await attempt(async () => {
    try {
      await requestVoid(`${AUTH_BASE_PATH}/sessions/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch (error) {
      // It had left already: what was wanted.
      if (!(error instanceof ApiError && error.status === 404)) throw error;
    }
    return true;
  });
  if (!problem) devices.change((all) => all.filter((one) => one.id !== id));
  return problem;
}
