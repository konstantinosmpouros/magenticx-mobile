/**
 * How a screen sets the dock: call it with what the dock should show. Only the
 * screen in front has a say, so going back restores the dock by itself.
 */
import { useIsFocused } from "expo-router";
import { useEffect } from "react";

import { useDockStore, type DockConfig } from "./dockStore";

export function useDock(config: DockConfig): void {
  const focused = useIsFocused();
  const show = useDockStore((store) => store.show);
  // After every render on purpose: the handlers in `config` close over the screen's latest state.
  useEffect(() => {
    if (focused) show(config);
  });
}
