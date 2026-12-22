/** What a call has to show under the name: a problem, what waits for the person, or the words being said. */
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { spacing } from "@/shared/theme/tokens";
import { Txt } from "@/shared/ui/Txt";
import { ApprovalCard, QuestionCard } from "@/shared/ui/waiting";

import type { Call } from "./useCall";

export function CallWords({ call: { problem, waiting, words } }: { call: Call }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View pointerEvents="box-none" style={styles.below}>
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
  );
}

const styles = StyleSheet.create({
  below: { paddingHorizontal: spacing.gutter, paddingTop: 14 },
  settings: { alignSelf: "flex-start", marginTop: spacing.md },
});
