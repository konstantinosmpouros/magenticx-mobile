/** Whether someone is signed in. In memory until the bridge gives real sessions, so every start asks again. */
import { create } from "zustand";

type Session = { signedIn: boolean; enter: () => void; leave: () => void };

export const useSession = create<Session>()((set) => ({
  signedIn: false,
  enter: () => set({ signedIn: true }),
  leave: () => set({ signedIn: false }),
}));
