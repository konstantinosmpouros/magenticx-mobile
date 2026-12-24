/** A written answer read aloud. One at a time, and never over a call or a dictation. */
import { create } from "zustand";

import { nextSpokenPieces } from "@/core";

import { speak } from "./api";
import { keepAwake } from "./awake";
import { hearingProblem, type VoiceProblem } from "./problem";
import { createSpeaker } from "./speaker";

type Reading = {
  /** The message being read. */
  id: string | null;
  /** In the person's own voice, or in another one, to hear how it sounds. */
  start: (
    id: string,
    text: string,
    onProblem: (problem: VoiceProblem) => void,
    voice?: string,
  ) => void;
  stop: () => void;
};

/** One sentence, so that it is heard soon, and then as much at a time as the platform takes. */
function piecesOf(text: string): string[] {
  const first = nextSpokenPieces(text, 0, { final: false, first: true });
  const rest = nextSpokenPieces(text, first.spokenUpTo, { final: true, first: false });
  return [...first.pieces, ...rest.pieces];
}

export const useReading = create<Reading>()((set, get) => {
  let pieces: string[] = [];
  /** How many of them the speaker was given. */
  let given = 0;
  let voice: string | undefined;
  let trouble: (problem: VoiceProblem) => void = () => undefined;

  const speaker = createSpeaker(async (text) => {
    try {
      return await speak(text, voice);
    } catch (error) {
      if (get().id !== null) {
        get().stop();
        trouble(hearingProblem(error));
      }
      return null;
    }
  });
  const give = (count: number) => {
    for (; given < Math.min(count, pieces.length); given += 1) speaker.say(pieces[given]);
  };
  speaker.listenTo({
    // The next one is made while this one is heard: a long answer is not paid for before it is wanted.
    onWords: (piece, said) => {
      if (said === 0) give(pieces.indexOf(piece) + 2);
    },
    onIdle: () => {
      // A piece with nothing in it to say, such as a table, ends without being heard.
      if (given < pieces.length) give(given + 1);
      else get().stop();
    },
  });

  return {
    id: null,
    start: (id, text, onProblem, asked) => {
      get().stop();
      trouble = onProblem;
      voice = asked;
      pieces = piecesOf(text);
      given = 0;
      set({ id });
      void speaker
        .prepare()
        .catch(() => undefined)
        .then(() => {
          // Two at once: the first is over before a second one asked for later would be here.
          if (get().id === id) give(2);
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

// Listening is not touching. A dark screen puts the app away, and the reading stops with it.
useReading.subscribe(({ id }) => keepAwake("reading", id !== null));
