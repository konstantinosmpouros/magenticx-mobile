/**
 * What the person chose in the settings, kept on this phone.
 *
 * Nothing here is private: tokens never go through it (they belong in the
 * Keychain and the Keystore). The switches of the agents' memory and history are
 * the platform's own settings and move there once the app is connected.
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
  voice: string;
  notifyRequests: boolean;
  notifyAnswers: boolean;
  agentMemory: boolean;
  chatHistory: boolean;
  /** How long each agent thinks, by its id, where the person chose it. */
  efforts: Record<string, EffortLevel>;
  avatar: string;
  avatarLooks: Record<string, AvatarLook>;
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
      voice: "marin",
      notifyRequests: true,
      notifyAnswers: true,
      agentMemory: true,
      chatHistory: false,
      efforts: {},
      avatar: "auri",
      avatarLooks: {},
      change: (next) => set(next),
    }),
    { name: "preferences", version: 1, storage: createJSONStorage(() => storage) },
  ),
);
