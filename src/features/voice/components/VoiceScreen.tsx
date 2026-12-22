/** Voice: the magnet opens into two controls and the pet is free, with the agent's name and the words above it. */
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { useDock } from "@/shared/ui/dock";
import { AgentTitle, ModeBar } from "@/shared/ui/modes";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

import { useVoiceSession } from "../hooks/useVoiceSession";
import { sampleLines } from "../sampleLines";

export function VoiceScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const lines = sampleLines(i18n.language);
  const agent = useWorkspace((work) => work.agents.find(({ id }) => id === work.agent)?.name);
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
    pet: { state: muted ? "muted" : phase, label: agent ?? t("app.name") },
  });

  const words = phase === "speaking" ? lines.reply : lines.question;
  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <ModeBar mode="voice" />
      <AgentTitle line={muted ? t("voice.muted") : t(`voice.${phase}`)} />
      <Animated.View key={words} entering={FadeIn} style={styles.words}>
        <Txt variant="heading">{words}</Txt>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  words: { paddingHorizontal: spacing.lg, paddingTop: 14 },
});
