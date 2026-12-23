/** What is going on in the text field, for the dock around it: it grows while something is written. */
import { create } from "zustand";

import { useDraftFiles } from "@/shared/attachments";
import { useDictation } from "@/shared/voice";

import { TEXT_LINE } from "./geometry";

type Writing = {
  /** The person is in the field, or in a sheet they opened from it. */
  here: boolean;
  /** Something is written in it. */
  words: boolean;
  /** How tall the text is. */
  height: number;
};

const NOTHING: Writing = { here: false, words: false, height: TEXT_LINE };

export const useWriting = create<Writing>()(() => NOTHING);

export const stopWriting = (): void => useWriting.setState(NOTHING);

/** What the bar shows: whether it is open, and whether its last control is the pet or a button. */
export function useBar() {
  const { here, words, height } = useWriting();
  const files = useDraftFiles((draft) => draft.files.length > 0);
  const dictating = useDictation((dictation) => dictation.phase !== "off");
  const ready = words || files;
  return {
    open: here || ready || dictating,
    /** There is something to send. */
    ready,
    dictating,
    text: dictating ? TEXT_LINE : height,
  };
}
