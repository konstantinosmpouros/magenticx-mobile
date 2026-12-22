/** The root of every screen: checks the build's settings, starts the language, sets the theme. */
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { readEnv } from "@/shared/config/env";
import { startI18n } from "@/shared/i18n";
import { useTheme } from "@/shared/theme/useTheme";

readEnv();
startI18n();

export default function RootLayout() {
  const { mode, colors } = useTheme();
  const base = mode === "dark" ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
      primary: colors.text,
    },
  };
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </ThemeProvider>
  );
}
