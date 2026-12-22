/** What the one dock shows now. Screens say it through `useDock`; only the dock reads it. */
import type { ReactElement } from "react";
import { create } from "zustand";

import type { CompanionState } from "@/core";
import type { IconName } from "@/shared/ui/Icon";

import type { DockShape } from "./geometry";

export type DockAction = {
  label: string;
  /** What a screen reader says, when the label alone is too short. */
  spoken?: string;
  /** One of the app's icons, or a mark with its own colours. */
  icon: IconName | ReactElement;
  onPress: () => void;
  /** The action goes out into the world: it takes a press and hold, never a tap. */
  hold?: boolean;
};

export type DockComposer = {
  placeholder: string;
  onSend: (text: string) => void;
};

export type DockConfig = {
  shape: DockShape;
  actions?: { left: DockAction; right: DockAction };
  composer?: DockComposer;
  pet: { state: CompanionState; label: string; onPress?: () => void };
  /** One line above the dock. */
  hint?: string;
};

type DockStore = { config: DockConfig | null; show: (config: DockConfig) => void };

export const useDockStore = create<DockStore>()((set) => ({
  config: null,
  show: (config) => set({ config }),
}));
