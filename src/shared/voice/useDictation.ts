/**
 * A message said instead of written: the microphone stays open until the person is done,
 * the platform writes it down, and the words go into the draft to be read before they are sent.
 */
import { AppState } from "react-native";
import { create } from "zustand";

import { writeDown } from "./api";
import { keepAwake } from "./awake";
import { mayListen, record, stopListening } from "./microphone";
import { hearingProblem, type VoiceProblem } from "./problem";
import { useReading } from "./useReading";

/** `writing`: the platform is putting it in words. */
type DictationPhase = "off" | "listening" | "writing";

type Dictation = {
  phase: DictationPhase;
  problem: VoiceProblem | null;
  /** Listen. `onWords` gets what was said, once. */
  start: (onWords: (words: string) => void) => Promise<void>;
  /** Enough: write it down. */
  finish: () => Promise<void>;
  /** Forget it. */
  cancel: () => void;
};

/** Long enough for any message, and far below what the platform takes. */
export const LONGEST_MS = 5 * 60_000;

export const useDictation = create<Dictation>()((set, get) => {
  /** Every start and every end is a new one, so what an old one still brings counts for nothing. */
  let visit = 0;
  let take: (() => Uint8Array | null) | null = null;
  let give: (words: string) => void = () => {};
  let longest: ReturnType<typeof setTimeout> | undefined;
  let stopWatching = () => {};

  const stop = () => {
    visit += 1;
    clearTimeout(longest);
    stopWatching();
    take = null;
  };
  return {
    phase: "off",
    problem: null,
    start: async (onWords) => {
      if (get().phase !== "off") return;
      stop();
      useReading.getState().stop();
      const mine = visit;
      give = onWords;
      set({ phase: "listening", problem: null });
      const granted = await mayListen(true).catch(() => false);
      if (mine !== visit) return;
      if (!granted) return set({ phase: "off", problem: "microphone" });
      try {
        const done = await record();
        if (mine !== visit) return stopListening();
        take = done;
        longest = setTimeout(() => void get().finish(), LONGEST_MS);
        // Put away, the phone gives only silence: what was said until then is written down.
        // Not watched before this: Android's question about the microphone puts the app away too.
        const watch = AppState.addEventListener("change", (state) => {
          if (state === "background") void get().finish();
        });
        stopWatching = () => watch.remove();
      } catch {
        if (mine === visit) set({ phase: "off", problem: "microphone" });
      }
    },
    finish: async () => {
      if (get().phase !== "listening") return;
      const sound = take?.() ?? null;
      stop();
      const mine = visit;
      if (!sound) return set({ phase: "off", problem: "unheard" });
      set({ phase: "writing" });
      try {
        const words = await writeDown(sound);
        if (mine !== visit) return;
        set({ phase: "off", problem: words ? null : "unheard" });
        if (words) give(words);
      } catch (error) {
        if (mine === visit) set({ phase: "off", problem: hearingProblem(error) });
      }
    },
    cancel: () => {
      if (get().phase === "listening") stopListening();
      stop();
      set({ phase: "off", problem: null });
    },
  };
});

useDictation.subscribe(({ phase }) => keepAwake("dictation", phase === "listening"));
