/** The root of every screen: settings, language, typeface, theme, navigation, and the dock above it all. */
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import i18n from "i18next";
import { useEffect } from "react";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { useSession } from "@/features/auth/hooks/useSession";
import { readEnv } from "@/shared/config/env";
import { startI18n } from "@/shared/i18n";
import { useAppFonts } from "@/shared/theme/useAppFonts";
import { useTheme } from "@/shared/theme/useTheme";
import { Dock } from "@/shared/ui/dock";
import { useWorkspace } from "@/shared/workspace";

readEnv();
startI18n();
useWorkspace.getState().loadSample(i18n.language);
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { mode, colors } = useTheme();
  const ready = useAppFonts();
  const signedIn = useSession((session) => session.signedIn);
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);
  if (!ready) return null;

  const base = mode === "dark" ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.background,
      text: colors.ink,
      border: colors.line,
      primary: colors.ink,
    },
  };
  return (
    <KeyboardProvider>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="sign-in" options={{ animation: "fade" }} />
          </Stack.Protected>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="index" options={{ animation: "fade" }} />
            <Stack.Screen name="chat/new" />
            <Stack.Screen name="chat/[id]" />
            <Stack.Screen name="approvals/[id]" />
            {/* The pet travels here from the dock, so the screen under it only fades. */}
            <Stack.Screen name="voice" options={{ animation: "fade" }} />
          </Stack.Protected>
        </Stack>
        <Dock />
      </ThemeProvider>
    </KeyboardProvider>
  );
}
