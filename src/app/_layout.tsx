/** The root of every screen: settings, language, typeface, theme, navigation, the dock above it, and the panels above that. */
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import i18n from "i18next";
import { useEffect } from "react";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { AttachSheet } from "@/features/attachments/components/AttachSheet";
import { providerName } from "@/features/auth/components/ProviderMark";
import { ConversationsPanel } from "@/features/conversations/components/ConversationsPanel";
import { AgentsSheet } from "@/features/home/components/AgentsSheet";
import { NotificationsSheet } from "@/features/notifications/components/NotificationsSheet";
import { SettingsSheet } from "@/features/settings/components/SettingsSheet";
import { readEnv } from "@/shared/config/env";
import { languageFor, showLanguage, startI18n } from "@/shared/i18n";
import { usePreferences, usePreferencesReady } from "@/shared/preferences";
import { useSession } from "@/shared/session";
import { useAppFonts } from "@/shared/theme/useAppFonts";
import { useTheme } from "@/shared/theme/useTheme";
import { Dock } from "@/shared/ui/dock";
import { SidePanel, usePanels } from "@/shared/ui/panels";
import { useWorkspace } from "@/shared/workspace";

readEnv();
startI18n();
useWorkspace.getState().loadSample(i18n.language);
void useSession.getState().restore();
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { mode, colors } = useTheme();
  const fonts = useAppFonts();
  const remembered = usePreferencesReady();
  const { status, user, provider, leave } = useSession();
  const signedIn = status === "signedIn";
  const ready = fonts && remembered && status !== "restoring";
  const language = usePreferences((preferences) => preferences.language);
  const closeAll = usePanels((panels) => panels.closeAll);

  useEffect(() => {
    if (!remembered) return;
    const next = languageFor(language);
    void showLanguage(next).then((changed) => {
      // The sample is written in a language too.
      if (changed) useWorkspace.getState().loadSample(next);
    });
  }, [remembered, language]);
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
    // Said outright: in Expo Go it cannot tell that the app fills the screen, and would keep clear of the system bars.
    <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style={mode === "dark" ? "light" : "dark"} />
        <SidePanel panel={signedIn ? <ConversationsPanel /> : null}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="sign-in" options={{ animation: "fade" }} />
            </Stack.Protected>
            <Stack.Protected guard={signedIn}>
              <Stack.Screen name="index" options={{ animation: "fade" }} />
              <Stack.Screen name="chat/[id]" />
              <Stack.Screen name="approvals/[id]" />
              {/* The pet travels here from the dock, so the screen under it only fades. */}
              <Stack.Screen name="voice" options={{ animation: "fade" }} />
              <Stack.Screen name="avatar" options={{ animation: "fade" }} />
            </Stack.Protected>
          </Stack>
          <Dock />
        </SidePanel>
        <AgentsSheet />
        <AttachSheet />
        <NotificationsSheet />
        <SettingsSheet
          account={{
            name: user?.displayName ?? user?.username ?? "",
            provider: providerName(provider),
          }}
          onSignOut={() => {
            closeAll();
            void leave();
          }}
        />
      </ThemeProvider>
    </KeyboardProvider>
  );
}
