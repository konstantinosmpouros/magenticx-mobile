/** Voice: the magnet opens into two controls and the pet is free, with the words above it. */
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { useDock } from "@/shared/ui/dock";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

import { useVoiceSession } from "../hooks/useVoiceSession";

export function VoiceScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const lines = useWorkspace((work) => work.voice);
  const { phase, muted, toggleMute } = useVoiceSession();

  useDock({
    shape: "open",
    actions: {
      left: muted
        ? { label: t("voice.unmute"), icon: "mic", onPress: toggleMute }
        : { label: t("voice.mute"), icon: "micOff", onPress: toggleMute },
      right: {
        label: t("voice.end"),
        icon: "close",
        onPress: () => (router.canGoBack() ? router.back() : router.replace("/")),
      },
    },
    pet: { state: muted ? "muted" : phase, label: lines.agent },
  });

  const words = phase === "speaking" ? lines.reply : lines.question;
  return (
    <View
      style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 14 }]}
    >
      <Txt variant="small" color="muted" accessibilityLiveRegion="polite">
        {muted ? t("voice.muted") : t(`voice.${phase}`, { agent: lines.agent })}
      </Txt>
      <Animated.View key={words} entering={FadeIn}>
        <Txt variant="title">{words}</Txt>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: spacing.lg, gap: 10 },
});
