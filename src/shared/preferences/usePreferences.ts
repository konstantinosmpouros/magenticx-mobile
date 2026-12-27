/**
 * What the person chose in the settings, kept on this phone.
 *
 * Nothing here is private: tokens never go through it (they belong in the
 * Keychain and the Keystore). What belongs to the person and not to the phone,
 * such as the voice and the agents' memory, is the platform's (`features/settings`).
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { EffortLevel } from "@/core";

export type ThemeChoice = "system" | "light" | "dark";

/** What a character wears. */
export type AvatarLook = {
  hat: "none" | "cap" | "beanie" | "top";
  glasses: "none" | "round" | "sun";
};

export type Preferences = {
  theme: ThemeChoice;
  /** `null` follows the phone. */
  language: string | null;
  /** How long each agent thinks, by its id, where the person chose it. */
  efforts: Record<string, EffortLevel>;
  avatar: string;
  avatarLooks: Record<string, AvatarLook>;
  /** The conversations whose side ones are folded away in the list, by their ids. */
  folded: string[];
  /** They were offered notifications. Once is enough: the settings have them too. */
  offeredNotifications: boolean;
};

/**
 * Choices that cannot be read count as none. The app waits for them before its
 * first screen, so an error here would keep it closed for good.
 */
const storage = {
  ...{ setItem: AsyncStorage.setItem, removeItem: AsyncStorage.removeItem },
  getItem: async (name: string) => {
    try {
      const kept = await AsyncStorage.getItem(name);
      JSON.parse(kept ?? "null");
      return kept;
    } catch {
      return null;
    }
  },
};

type Store = Preferences & { change: (next: Partial<Preferences>) => void };

export const usePreferences = create<Store>()(
  persist(
    (set) => ({
      theme: "system",
      language: null,
      efforts: {},
      avatar: "auri",
      avatarLooks: {},
      folded: [],
      offeredNotifications: false,
      change: (next) => set(next),
    }),
    { name: "preferences", version: 1, storage: createJSONStorage(() => storage) },
  ),
);
