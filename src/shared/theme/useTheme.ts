/** The colours of the phone's current light or dark mode. */
import { useColorScheme } from "react-native";

import { colors, type ColorToken, type ThemeMode } from "./tokens";

export function useTheme(): { mode: ThemeMode; colors: Record<ColorToken, string> } {
  const mode: ThemeMode = useColorScheme() === "dark" ? "dark" : "light";
  return { mode, colors: colors[mode] };
}
