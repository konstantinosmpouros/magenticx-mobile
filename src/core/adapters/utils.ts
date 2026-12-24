/** Stands in for the platform's `shared/lib/utils`, which also holds the browser's cookies: only what the copied files ask for. */
import {
  CUSTOM_INSTRUCTIONS_LIMITS,
  DEFAULT_PERSONALITY,
  PERSONALITY_PRESETS,
  type PersonalityId,
} from "../platform/shared/lib/consts/personalization";
import {
  DEFAULT_REALTIME_VOICE,
  REALTIME_VOICES,
  type RealtimeVoice,
} from "../platform/shared/lib/consts/voice";
import type { CustomInstructions } from "../platform/shared/lib/types/preferences";

/** `text` as a literal inside a RegExp. */
export const escapeRegExp = (text: string): string => text.replace(/[-[\]/{}()*+?.\\^$|]/g, "\\$&");

/** 1240 as "1.2K", a million as "1M". */
export const formatCompactTokens = (tokens: number): string => {
  if (tokens < 1000) return String(tokens);
  const [size, unit] = tokens < 999_500 ? [tokens / 1000, "K"] : [tokens / 1_000_000, "M"];
  return `${Number(size.toFixed(size < 10 ? 1 : 0))}${unit}`;
};

const idOf = (value: unknown): string =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

/** A voice this version knows, or the usual one. */
export const normalizeRealtimeVoice = (value: unknown): RealtimeVoice =>
  REALTIME_VOICES.find(({ id }) => id === idOf(value))?.id ?? DEFAULT_REALTIME_VOICE;

/** A personality this version knows, or none. */
export const normalizePersonality = (value: unknown): PersonalityId =>
  PERSONALITY_PRESETS.find(({ id }) => id === idOf(value))?.id ?? DEFAULT_PERSONALITY;

/** What the person wrote for the agents, no longer than the platform takes. */
export function normalizeCustomInstructions(value: unknown): CustomInstructions {
  const said = (value ?? {}) as Record<string, unknown>;
  const text = (name: keyof typeof CUSTOM_INSTRUCTIONS_LIMITS) => {
    const words = said[name];
    return typeof words === "string" ? words.slice(0, CUSTOM_INSTRUCTIONS_LIMITS[name]) : "";
  };
  return {
    enabled: said.enabled === true,
    ...{ nickname: text("nickname"), occupation: text("occupation") },
    ...{ traits: text("traits"), about: text("about") },
  };
}
