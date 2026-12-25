/** The phone's own voice, for the few words the app says by itself. An agent's answer has the platform's. */
import * as Speech from "expo-speech";

/** A phone with no voice in this language shows the words for about as long as saying them takes. */
const LETTER_MS = 65;
const LOOK_MS = 250;

type Events = {
  /** How much of it was said, 0..1. */
  onWords: (said: number) => void;
  onEnd: () => void;
};

/** Say it. What it gives back stops it, and then nothing more is told. */
export function sayIt(text: string, language: string, { onWords, onEnd }: Events): () => void {
  let over = false;
  let silent: ReturnType<typeof setInterval> | undefined;
  const end = () => {
    if (over) return;
    over = true;
    clearInterval(silent);
    onEnd();
  };
  const showOnly = () => {
    if (over || silent) return;
    let said = 0;
    silent = setInterval(() => {
      said += LOOK_MS / (text.length * LETTER_MS);
      if (said < 1) onWords(said);
      else end();
    }, LOOK_MS);
  };
  Speech.speak(text, {
    language,
    onBoundary: ({ charIndex }: { charIndex: number }) => {
      if (!over) onWords(charIndex / text.length);
    },
    onDone: end,
    onError: showOnly,
  });
  return () => {
    over = true;
    clearInterval(silent);
    void Speech.stop();
  };
}
