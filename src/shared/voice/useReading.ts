/** A written answer read aloud. One at a time, and never over a call or a dictation. */
import { create } from "zustand";

import { nextSpokenPieces } from "@/core";
import { usePreferences } from "@/shared/preferences";

import { speak } from "./api";
import { hearingProblem, type VoiceProblem } from "./problem";
import { createSpeaker } from "./speaker";

type Reading = {
  /** The message being read. */
  id: string | null;
  start: (id: string, text: string, onProblem: (problem: VoiceProblem) => void) => void;
  stop: () => void;
};

export const useReading = create<Reading>()((set, get) => {
  let pieces: string[] = [];
  let trouble: (problem: VoiceProblem) => void = () => undefined;

  const speaker = createSpeaker(async (text) => {
    try {
      return await speak(text, usePreferences.getState().voice);
    } catch (error) {
      if (get().id !== null) {
        get().stop();
        trouble(hearingProblem(error));
      }
      return null;
    }
  });
  const next = () => {
    const piece = pieces.shift();
    if (piece) speaker.say(piece);
  };
  speaker.listenTo({
    // The next one is made while this one is heard: a long answer is not paid for before it is wanted.
    onWords: (_, said) => {
      if (said === 0) next();
    },
    onIdle: () => {
      // A piece with nothing in it to say, such as a table, ends without being heard.
      if (pieces.length > 0) next();
      else get().stop();
    },
  });

  return {
    id: null,
    start: (id, text, onProblem) => {
      get().stop();
      trouble = onProblem;
      pieces = nextSpokenPieces(text, 0, { final: true, first: true }).pieces;
      set({ id });
      void speaker
        .prepare()
        .catch(() => undefined)
        .then(() => {
          if (get().id === id) next();
        });
    },
    stop: () => {
      if (get().id === null) return;
      pieces = [];
      set({ id: null });
      speaker.silence();
      speaker.close();
    },
  };
});
