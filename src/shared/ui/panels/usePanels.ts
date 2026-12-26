/**
 * Which panel is open. The list of conversations is a side panel; everything
 * else comes up from the bottom, one at a time, also over the side panel.
 */
import { Keyboard } from "react-native";
import { create } from "zustand";

export type SheetName =
  | "account"
  | "agents"
  | "attach"
  | "context"
  | "delete"
  | "notifications"
  | "notify"
  | "rename"
  | "report"
  | "settings"
  | "share";

/** What a panel is about, when it is not about the whole app. */
export type PanelSubject = { conversationId: string; messageId?: string };

type Panels = {
  menu: boolean;
  sheet: SheetName | null;
  /** Stays after the panel closes, for as long as it takes to slide away. */
  about: PanelSubject | null;
  openMenu: () => void;
  openSheet: (sheet: SheetName, about?: PanelSubject) => void;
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
    about: null,
    openMenu: () => show({ menu: true }),
    openSheet: (sheet, about) => show(about ? { sheet, about } : { sheet }),
    closeSheet: () => set({ sheet: null }),
    closeAll: () => show({ menu: false, sheet: null }),
  };
});
