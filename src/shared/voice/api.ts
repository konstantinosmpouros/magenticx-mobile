/** The two things voice asks of the platform: what was said, and how an answer sounds. */
import { z } from "zod";

import { VOICE_BASE_PATH } from "@/core";
import { ApiError, authorized, useSession } from "@/shared/session";

import { writeSound } from "./files";

const HeardSchema = z.object({ text: z.string() });

const pathOf = (what: "transcribe" | "speak") => {
  const { user } = useSession.getState();
  if (!user) throw new ApiError(401);
  return `${VOICE_BASE_PATH}/agent/${encodeURIComponent(user.id)}/${what}`;
};

type Turn = {
  sound: Uint8Array;
  /** Where it was said, when the platform knows the conversation: its language is a hint. */
  conversationId?: string;
  languages: string[];
};

/** What the person said, in words. */
export async function hear({ sound, conversationId, languages }: Turn): Promise<string> {
  const form = new FormData();
  // Expo's `fetch` takes the bytes as they are: what was said is never written on the phone.
  const audio = { name: "turn.wav", type: "audio/wav", bytes: () => Promise.resolve(sound) };
  form.append("audio", audio as unknown as Blob);
  if (conversationId) form.append("conversationId", conversationId);
  form.append("browserLanguages", languages.slice(0, 8).join(","));
  const response = await authorized(pathOf("transcribe"), { method: "POST", form });
  return HeardSchema.parse(await response.json()).text.trim();
}

/** A piece of an answer as a sound file, or none when there is nothing in it to say: a table, an address. */
export async function speak(text: string, voice: string): Promise<string | null> {
  try {
    const body = { text, voice };
    // React Native's own `fetch` has no plain bytes to give.
    const response = await authorized(pathOf("speak"), { method: "POST", body, live: true });
    return writeSound(new Uint8Array(await response.arrayBuffer()));
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return null;
    throw error;
  }
}
