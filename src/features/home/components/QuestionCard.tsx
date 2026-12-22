/** An agent's question with its answers: one tap and it goes on. */
import { Pressable, StyleSheet, View } from "react-native";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";
import type { QuestionRequest } from "@/shared/workspace";

export function QuestionCard({
  request,
  onAnswer,
}: {
  request: QuestionRequest;
  onAnswer: (answer: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.soft }]}>
      <View style={styles.who}>
        <Txt variant="small">{request.agent}</Txt>
        <Txt variant="small" color="muted">
          {request.ago}
        </Txt>
      </View>
      <Txt variant="heading" style={styles.ask}>
        {request.ask}
      </Txt>
      <View style={styles.answers}>
        {request.options.map((option) => (
          <Pressable
            key={option}
            accessibilityRole="button"
            onPress={() => onAnswer(option)}
            style={({ pressed }) => [
              styles.answer,
              { backgroundColor: pressed ? colors.line : colors.background },
            ]}
          >
            <Txt variant="label">{option}</Txt>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, paddingTop: 20, paddingBottom: 22, paddingHorizontal: 22 },
  who: { flexDirection: "row", justifyContent: "space-between" },
  ask: { marginTop: 10, marginBottom: 16 },
  answers: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  answer: {
    flexGrow: 1,
    minHeight: 46,
    borderRadius: 23,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
