/** What the one dock shows now. Screens say it through `useDock`; only the dock reads it. */
import type { ReactElement } from "react";
import { create } from "zustand";

import type { CompanionState } from "@/core";
import type { PickedFile } from "@/shared/attachments";
import type { IconName } from "@/shared/ui/Icon";

import type { DockShape, PetSpot } from "./geometry";

export type DockAction = {
  label: string;
  /** What a screen reader says, when the label alone is too short. */
  spoken?: string;
  /** One of the app's icons, or a mark with its own colours. */
  icon?: IconName | ReactElement;
  /** The actions are a choice, and this is the one made. */
  selected?: boolean;
  onPress: () => void;
  /** The action goes out into the world: it takes a press and hold, never a tap. */
  hold?: boolean;
};

export type DockComposer = {
  placeholder: string;
  /** The text may be empty when files go with it. */
  onSend: (text: string, files: PickedFile[]) => void;
  /** An answer is being written: the button stops it, and what is written waits for its end. */
  onStop?: () => void;
  /** Only words can go now, so there is nothing to add. */
  wordsOnly?: boolean;
};

export type DockConfig = {
  shape: DockShape;
  actions?: { left: DockAction; right: DockAction };
  composer?: DockComposer;
  pet: {
    state: CompanionState;
    label: string;
    onPress?: () => void;
    /** Where it goes in, for the shape `inside`. */
    spot?: PetSpot;
  };
  /** One line above the dock. */
  hint?: string;
};

type DockStore = { config: DockConfig | null; show: (config: DockConfig) => void };

export const useDockStore = create<DockStore>()((set) => ({
  config: null,
  show: (config) => set({ config }),
}));
