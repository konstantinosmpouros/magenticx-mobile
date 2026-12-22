/** Whether someone is signed in. In memory until the bridge gives real sessions, so every start asks again. */
import { create } from "zustand";

import type { Provider } from "../components/ProviderMark";

type Session = {
  signedIn: boolean;
  provider: Provider;
  enter: (provider: Provider) => void;
  leave: () => void;
};

export const useSession = create<Session>()((set) => ({
  signedIn: false,
  provider: "microsoft",
  enter: (provider) => set({ signedIn: true, provider }),
  leave: () => set({ signedIn: false }),
}));
