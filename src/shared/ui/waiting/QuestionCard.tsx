/** An agent's questions, one at a time: a tap on an answer goes on to the next, and after the last one so does the agent. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { radius, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace, type QuestionRequest } from "@/shared/workspace";

import { useProblem, useWhere } from "./texts";

type QuestionCardProps = {
  request: QuestionRequest;
  /** Go where an answer can be written. Without it, that is right here: in the bar below. */
  onOpen?: () => void;
};

export function QuestionCard({ request, onOpen }: QuestionCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { agent, title } = useWhere(request);
  const problem = useProblem(request);
  const answer = useWorkspace((work) => work.answer);
  const { id, questions, given, sending } = request;
  const question = questions[given.length];
  /** Kept with its question, so the next one starts with nothing chosen. */
  const [picked, setPicked] = useState({ of: question.id, options: [] as string[] });
  const chosen = picked.of === question.id ? picked.options : [];

  const choose = (option: string) => {
    if (!question.multiple) return void answer(id, { selected: [option], text: "" });
    const options = chosen.includes(option)
      ? chosen.filter((other) => other !== option)
      : [...chosen, option];
    setPicked({ of: question.id, options });
  };
  return (
    <View style={[styles.card, { backgroundColor: colors.soft, opacity: sending ? 0.5 : 1 }]}>
      <View style={styles.who}>
        <Txt variant="small">{onOpen ? agent : t("question.asks")}</Txt>
        <Txt variant="small" color="muted" numberOfLines={1} style={styles.title}>
          {questions.length > 1
            ? t("question.step", { number: given.length + 1, total: questions.length })
            : onOpen
              ? title
              : request.task
                ? agent
                : ""}
        </Txt>
      </View>
      <Txt variant="heading" accessibilityLiveRegion="polite">
        {question.question}
      </Txt>
      {question.options.length > 0 ? (
        <View style={styles.answers}>
          {question.options.map((option) => {
            const on = chosen.includes(option);
            return (
              <Pressable
                key={option}
                accessibilityRole={question.multiple ? "checkbox" : "button"}
                accessibilityState={question.multiple ? { checked: on } : undefined}
                disabled={sending}
                onPress={() => choose(option)}
                style={({ pressed }) => [
                  styles.answer,
                  { backgroundColor: on ? colors.ink : pressed ? colors.line : colors.background },
                ]}
              >
                <Txt variant="label" color={on ? "onInk" : "ink"} style={styles.option}>
                  {option}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {problem ? (
        <Txt variant="small" color="muted" accessibilityLiveRegion="polite">
          {problem}
        </Txt>
      ) : null}
      <View style={styles.links}>
        {chosen.length > 0 ? (
          <Link
            label={t("question.go")}
            disabled={sending}
            onPress={() => void answer(id, { selected: chosen, text: "" })}
          />
        ) : null}
        {onOpen ? <Link label={t("question.write")} onPress={onOpen} /> : null}
        {question.required || chosen.length > 0 ? null : (
          <Link
            label={t("question.skip")}
            quiet
            disabled={sending}
            onPress={() => void answer(id, { selected: [], text: "" })}
          />
        )}
      </View>
    </View>
  );
}

type LinkProps = { label: string; onPress: () => void; quiet?: boolean; disabled?: boolean };

function Link({ label, onPress, quiet = false, disabled }: LinkProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
      style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
    >
      <Txt variant="label" color={quiet ? "muted" : "ink"}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, paddingVertical: 20, paddingHorizontal: 22, gap: 14 },
  who: { flexDirection: "row", justifyContent: "space-between", gap: 14 },
  title: { flexShrink: 1 },
  answers: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  answer: {
    flexGrow: 1,
    minHeight: TOUCH + 2,
    borderRadius: 23,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  option: { textAlign: "center" },
  links: { flexDirection: "row", flexWrap: "wrap", gap: 24 },
});
