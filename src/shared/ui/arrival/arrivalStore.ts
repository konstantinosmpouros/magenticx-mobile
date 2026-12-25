/**
 * The way in, from the splash screen to home, as one movement.
 *
 * One rule for everything on it: nothing appears and nothing fades. A part comes from
 * an edge of the screen or out of a part that is already there, and leaves the same way.
 */
import { create } from "zustand";

/** `logo` the splash screen's logo stands alone, `flow` the parts are coming in, `here` the way in is over. */
export type Stage = "logo" | "flow" | "here";

type Arrival = {
  stage: Stage;
  /** When it reached this stage. */
  since: number;
  reach: (stage: Stage) => void;
};

export const useArrival = create<Arrival>()((set) => ({
  stage: "logo",
  since: 0,
  reach: (stage) => set({ stage, since: Date.now() }),
}));
