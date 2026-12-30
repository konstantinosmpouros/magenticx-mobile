/** The root of every screen: settings, language, typeface, theme, navigation, the dock above it, and the panels above that. */
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { AttachSheet } from "@/features/attachments/components/AttachSheet";
import { AccountSheet } from "@/features/auth/components/AccountSheet";
import { providerName } from "@/shared/ui/ProviderMark";
import { ContextSheet } from "@/features/chat/components/ContextSheet";
import { ConversationsPanel } from "@/features/conversations/components/ConversationsPanel";
import { DeleteSheet } from "@/features/conversations/components/DeleteSheet";
import { RenameSheet } from "@/features/conversations/components/RenameSheet";
import { ReportSheet } from "@/features/conversations/components/ReportSheet";
import { ShareSheet } from "@/features/conversations/components/ShareSheet";
import { AgentsSheet } from "@/features/home/components/AgentsSheet";
import { NotificationsSheet } from "@/features/notifications/components/NotificationsSheet";
import { OfferSheet } from "@/features/notifications/components/OfferSheet";
import { SettingsSheet } from "@/features/settings/components/SettingsSheet";
import { readEnv } from "@/shared/config/env";
import { languageFor, showLanguage, startI18n } from "@/shared/i18n";
import { usePreferences, usePreferencesReady } from "@/shared/preferences";
import { startPush, usePush } from "@/shared/push";
import { nameOf, useSession } from "@/shared/session";
import { useAppFonts } from "@/shared/theme/useAppFonts";
import { useTheme } from "@/shared/theme/useTheme";
import { useArrival } from "@/shared/ui/arrival";
import { Dock } from "@/shared/ui/dock";
import { MenuHost } from "@/shared/ui/menu";
import { SidePanel, usePanels } from "@/shared/ui/panels";
import { ToastHost } from "@/shared/ui/toast";
import { ViewerHost } from "@/shared/ui/viewer";
import { useWorkspaceSync } from "@/shared/workspace";

readEnv();
startI18n();
startPush();
void useSession.getState().restore();
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { mode, colors } = useTheme();
  const fonts = useAppFonts();
  const remembered = usePreferencesReady();
  const { status, user, provider, leave } = useSession();
  const arriving = useArrival((arrival) => arrival.stage !== "here");
  const signedIn = status === "signedIn";
  const ready = fonts && remembered && status !== "restoring";
  const language = usePreferences((preferences) => preferences.language);
  const closeAll = usePanels((panels) => panels.closeAll);

  useWorkspaceSync();
  usePush(ready && signedIn && !arriving);

  useEffect(() => {
    if (remembered) void showLanguage(languageFor(language));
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
              <Stack.Screen name="sign-in" options={{ animation: "none" }} />
            </Stack.Protected>
            <Stack.Protected guard={signedIn}>
              {/* From sign-in its parts glide in by themselves, so the screen under them only changes hands. */}
              <Stack.Screen name="index" options={{ animation: arriving ? "none" : "fade" }} />
              {/* A conversation is a place next to home, not a page under it. */}
              <Stack.Screen
                name="chat/[id]"
                options={{ animation: "fade", gestureEnabled: false }}
              />
              <Stack.Screen name="approvals/[id]" />
              <Stack.Screen name="approvals/text" />
              {/* The pet travels here from the dock, so the screen under it only fades. */}
              <Stack.Screen name="voice" options={{ animation: "fade" }} />
              <Stack.Screen name="avatar" options={{ animation: "fade" }} />
            </Stack.Protected>
          </Stack>
          <Dock />
        </SidePanel>
        <AccountSheet />
        <AgentsSheet />
        <AttachSheet />
        <ContextSheet />
        <NotificationsSheet />
        <OfferSheet />
        <RenameSheet />
        <ShareSheet />
        <ReportSheet />
        <DeleteSheet />
        <SettingsSheet
          account={{
            name: nameOf({ user }),
            provider: providerName(provider),
          }}
          onSignOut={() => {
            closeAll();
            void leave();
          }}
        />
        <MenuHost />
        <ViewerHost />
        <ToastHost />
      </ThemeProvider>
    </KeyboardProvider>
  );
}
