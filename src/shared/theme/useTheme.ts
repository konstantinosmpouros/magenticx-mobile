/** The colours to draw with: the theme chosen in the settings, or the phone's own. */
import { useColorScheme } from "react-native";

import { usePreferences } from "@/shared/preferences";

import { colors, type ColorToken, type ThemeMode } from "./tokens";

export function useTheme(): { mode: ThemeMode; colors: Record<ColorToken, string> } {
  const phone: ThemeMode = useColorScheme() === "dark" ? "dark" : "light";
  const choice = usePreferences((preferences) => preferences.theme);
  const mode = choice === "system" ? phone : choice;
  return { mode, colors: colors[mode] };
}
