/**
 * Which panel is open. The list of conversations is a side panel; everything
 * else comes up from the bottom, one at a time, also over the side panel.
 */
import { Keyboard } from "react-native";
import { create } from "zustand";

export type SheetName = "agents" | "attach" | "notifications" | "settings";

type Panels = {
  menu: boolean;
  sheet: SheetName | null;
  openMenu: () => void;
  openSheet: (sheet: SheetName) => void;
  closeSheet: () => void;
  /** Everything away, before going to another screen. */
  closeAll: () => void;
};

export const usePanels = create<Panels>()((set) => {
  /** The keyboard goes first, or it would go on writing into a field that is now covered. */
  const show = (next: Partial<Panels>) => {
    Keyboard.dismiss();
    set(next);
  };
  return {
    menu: false,
    sheet: null,
    openMenu: () => show({ menu: true }),
    openSheet: (sheet) => show({ sheet }),
    closeSheet: () => set({ sheet: null }),
    closeAll: () => show({ menu: false, sheet: null }),
  };
});
