/** Work that is still running, inside its own conversation: where it has got to, one block per step. */
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";
import type { RunningJob } from "@/shared/workspace";

/** The step being worked on breathes: the only sign that time is passing. */
function CurrentStep({ color }: { color: string }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(0.25, { duration: 800 }),
      -1,
      true,
      undefined,
      ReduceMotion.System,
    );
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.step, { backgroundColor: color }, style]} />;
}

export function JobProgress({ job }: { job: RunningJob }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={job.step}
      accessibilityValue={{ min: 0, max: job.total, now: job.done }}
    >
      <Txt>{job.step}</Txt>
      <View style={styles.steps}>
        {Array.from({ length: job.total }, (_, index) =>
          index === job.done - 1 ? (
            <CurrentStep key={index} color={colors.ink} />
          ) : (
            <View
              key={index}
              style={[
                styles.step,
                { backgroundColor: index < job.done ? colors.ink : colors.soft },
              ]}
            />
          ),
        )}
      </View>
      <Txt variant="small" color="muted">
        {t("chat.later")}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: "row", gap: 4, marginVertical: 12 },
  step: { flex: 1, height: 20, borderRadius: radius.mark },
});
