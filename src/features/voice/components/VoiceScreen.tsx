/** Voice: the magnet opens into two controls and the pet is free, with the agent's name and the words above it. */
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { CompanionState } from "@/core";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { useDock } from "@/shared/ui/dock";
import { AgentTitle, ModeBar } from "@/shared/ui/modes";
import { Txt } from "@/shared/ui/Txt";
import { ApprovalCard, QuestionCard } from "@/shared/ui/waiting";
import { useWorkspace } from "@/shared/workspace";

import { useVoiceSession } from "../hooks/useVoiceSession";
import type { VoicePhase } from "../useVoice";

const MOODS: Record<VoicePhase, CompanionState> = {
  opening: "idle",
  listening: "listening",
  thinking: "thinking",
  speaking: "speaking",
  waiting: "idle",
};

/** `conversationId`: the conversation it was opened from, which it goes on with. */
export function VoiceScreen({ conversationId }: { conversationId?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const agent = useWorkspace((work) => work.agents.find(({ id }) => id === work.agent)?.name);
  const voice = useVoiceSession(conversationId);
  const { phase, words, problem, toggleMute, interrupt } = voice;
  const here = useWorkspace((work) =>
    voice.conversationId ? (work.renamed[voice.conversationId] ?? voice.conversationId) : null,
  );
  const waiting = useWorkspace((work) =>
    work.waiting.find((item) => item.conversationId === here && !item.sending),
  );
  // An answer goes on in silence too: only the person is not heard.
  const muted = voice.muted && phase === "listening";
  const line = problem === "microphone" ? "silent" : muted ? "muted" : phase;
  const busy = phase === "thinking" || phase === "speaking";

  const end = () => {
    // What began here by voice is now a conversation, and it opens to be read.
    if (here && !conversationId) router.replace(`/chat/${here}`);
    else if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  useDock({
    shape: "open",
    actions: {
      left: voice.muted
        ? { label: t("voice.unmute"), icon: "mic", onPress: toggleMute }
        : { label: t("voice.mute"), icon: "micOff", onPress: toggleMute },
      right: { label: t("voice.end"), icon: "close", onPress: end },
    },
    pet: busy
      ? { state: MOODS[phase], label: t("voice.interrupt"), onPress: interrupt }
      : { state: muted ? "muted" : MOODS[phase], label: agent ?? t("app.name") },
    hint: phase === "speaking" ? t("voice.interrupt") : undefined,
  });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <ModeBar mode="voice" />
      <AgentTitle line={t(`voice.${line}`)} />
      <View style={styles.below}>
        {problem ? (
          <Animated.View key={problem} entering={FadeIn} accessibilityLiveRegion="polite">
            <Txt>{t(`voice.problem.${problem}`)}</Txt>
            {problem === "microphone" ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void Linking.openSettings()}
                hitSlop={10}
                style={({ pressed }) => [styles.settings, { opacity: pressed ? 0.5 : 1 }]}
              >
                <Txt variant="label">{t("voice.settings")}</Txt>
              </Pressable>
            ) : null}
          </Animated.View>
        ) : waiting?.kind === "approval" ? (
          <ApprovalCard
            request={waiting}
            onPress={() => router.push(`/approvals/${encodeURIComponent(waiting.id)}`)}
          />
        ) : waiting ? (
          <QuestionCard request={waiting} />
        ) : (
          <Animated.View key={words} entering={FadeIn}>
            <Txt variant="heading" numberOfLines={5}>
              {words}
            </Txt>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  below: { paddingHorizontal: spacing.gutter, paddingTop: 14 },
  settings: { alignSelf: "flex-start", marginTop: spacing.md },
});
