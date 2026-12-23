/** The one small menu of the app: what was touched, and what can be done with it. */
import { Keyboard, type ViewInstance } from "react-native";
import { create } from "zustand";

import type { IconName } from "../Icon";
import { whereIs, type Spot } from "./whereIs";

export type MenuItem = {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** The one that is on now. */
  chosen?: boolean;
  /** Set apart from the ones above it. */
  apart?: boolean;
};

type Menu = { spot: Spot; items: MenuItem[] };

export const useMenu = create<{ menu: Menu | null }>()(() => ({ menu: null }));

/** Open it beside what was touched. */
export function openMenu(touched: ViewInstance | null, items: MenuItem[]): void {
  whereIs(touched, (spot) => {
    Keyboard.dismiss();
    useMenu.setState({ menu: { spot, items } });
  });
}

export const closeMenu = (): void => useMenu.setState({ menu: null });
