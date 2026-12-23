/** Work that is still running, inside its own conversation: where it has got to, one block per step. */
import { StyleSheet, View } from "react-native";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";

import type { RunningJob } from "../answer";
import { Breathing } from "./Breathing";

export function JobProgress({ job }: { job: RunningJob }) {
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
            <Breathing key={index} style={[styles.step, { backgroundColor: colors.ink }]} />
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
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: "row", gap: 4, marginTop: 12 },
  step: { flex: 1, height: 20, borderRadius: radius.mark },
});
