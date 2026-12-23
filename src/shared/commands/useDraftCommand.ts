/** The command chosen for the message being written. It goes with it, or away with its draft. */
import { create } from "zustand";

type DraftCommand = {
  /** `alone`: it can also go without a word. */
  chosen: { name: string; alone: boolean } | null;
  /** The answer whose agent the person does not want to go on with. */
  left: string | null;
};

const NOTHING: DraftCommand = { chosen: null, left: null };

export const useDraftCommand = create<DraftCommand>()(() => NOTHING);

/** It went with its message. */
export const spendCommand = (): void => useDraftCommand.setState({ chosen: null });
export const forgetCommand = (): void => useDraftCommand.setState(NOTHING);
