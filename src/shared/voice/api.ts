/** What voice asks of the platform: what was said, in a call or for a message, and how an answer sounds. */
import { z } from "zod";

import { SPEECH_BASE_PATH, VOICE_BASE_PATH } from "@/core";
import { ApiError, authorized, useSession } from "@/shared/session";

import { writeSound } from "./files";

const HeardSchema = z.object({ text: z.string() });

const person = () => {
  const { user } = useSession.getState();
  if (!user) throw new ApiError(401);
  return encodeURIComponent(user.id);
};
const pathOf = (what: "transcribe" | "speak") => `${VOICE_BASE_PATH}/agent/${person()}/${what}`;

/** Expo's `fetch` takes the bytes as they are: what was said is never written on the phone. */
function formWith(sound: Uint8Array, name: string): FormData {
  const form = new FormData();
  const audio = { name, type: "audio/wav", bytes: () => Promise.resolve(sound) };
  form.append("audio", audio as unknown as Blob);
  return form;
}

type Turn = {
  sound: Uint8Array;
  /** Where it was said, when the platform knows the conversation: its language is a hint. */
  conversationId?: string;
  languages: string[];
};

/** What the person said, in words. */
export async function hear({ sound, conversationId, languages }: Turn): Promise<string> {
  const form = formWith(sound, "turn.wav");
  if (conversationId) form.append("conversationId", conversationId);
  form.append("browserLanguages", languages.slice(0, 8).join(","));
  const response = await authorized(pathOf("transcribe"), { method: "POST", form });
  return HeardSchema.parse(await response.json()).text.trim();
}

/** A message said instead of written, in words. */
export async function writeDown(sound: Uint8Array): Promise<string> {
  const form = formWith(sound, "dictation.wav");
  const path = `${SPEECH_BASE_PATH}/dictation/${person()}`;
  const response = await authorized(path, { method: "POST", form });
  return HeardSchema.parse(await response.json()).text.trim();
}

/**
 * A piece of an answer as a sound file, or none when there is nothing in it to say: a table, an address.
 * In the voice the person chose, which the platform knows, unless another one is asked for.
 */
export async function speak(text: string, voice?: string): Promise<string | null> {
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
