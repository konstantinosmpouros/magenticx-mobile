/** What the one dock shows now. Screens say it through `useDock`; only the dock reads it. */
import type { ReactElement } from "react";
import type { SharedValue } from "react-native-reanimated";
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
  /** Under a round control: how things are, never what a touch would do. */
  caption?: string;
  /** A round control that is off, or that nobody should be drawn to. The one that is lit is on. */
  quiet?: boolean;
  /** 0..1, drawn as a ring that grows around a round control. */
  level?: SharedValue<number>;
};

export type DockComposer = {
  placeholder: string;
  /** The text may be empty when files or a command go with it. False: it was not taken, and stays in the field. */
  onSend: (text: string, files: PickedFile[]) => boolean | void;
  /** An answer is being written: a button beside the last one stops it. */
  onStop?: () => void;
  /** Only words can go now, so there is nothing to add. */
  wordsOnly?: boolean;
  /** A message being said differently: its words are in the field until they are sent or left as they were. */
  editing?: { id: string; text: string; onCancel: () => void };
  /** Who it is written to, where that can still change. A tap opens the choice. */
  agent?: string;
  /** What the message is for, when it is not just words. It stands where the agent's name does, and a tap leaves it. */
  aim?: { icon?: IconName; label: string; leave: () => void };
  /** How full the agent's context window is, 0..1. A tap opens what fills it. */
  gauge?: { share: number; label: string; conversationId: string };
  /** The pet, as the last control of the bar: talk instead. */
  onTalk: () => void;
};

/** The three ways to be with an agent. */
export const MODES = ["text", "voice", "avatar"] as const;
export type Mode = (typeof MODES)[number];

export type DockConfig = {
  shape: DockShape;
  /** The screen is one of the three, so the choice between them stands under the dock. */
  mode?: Mode;
  /** How tall the line is that the screen itself stands under the dock. */
  under?: number;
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
  /** What stands over the text field, as wide as it, and how much room it takes: none until it is measured. */
  above?: { content: ReactElement; height: number };
};

type DockStore = { config: DockConfig | null; show: (config: DockConfig) => void };

export const useDockStore = create<DockStore>()((set) => ({
  config: null,
  show: (config) => set({ config }),
}));
