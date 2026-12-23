/**
 * The agent's steps, one under the other on one thread: what it did, and under
 * that what came of it. A tap on a step shows the rest of it.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { fonts, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Markdown } from "@/shared/ui/Markdown";
import { Txt } from "@/shared/ui/Txt";

import { stepsOf, type Step, type StepMore, type ThinkingBlock } from "../steps";
import { Breathing } from "./Breathing";

const MARK = 20;
const LINES = 16;

export function Steps({ block, going }: { block: ThinkingBlock; going: boolean }) {
  const { t } = useTranslation();
  const steps = stepsOf(block, going, t);
  return (
    <View>
      {steps.map((step, index) => (
        <StepRow key={step.id} step={step} last={index === steps.length - 1} />
      ))}
    </View>
  );
}

function StepRow({ step, last }: { step: Step; last: boolean }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const { icon, title, note, live, failed, more } = step;
  return (
    <View style={styles.step}>
      <View style={styles.side}>
        <View style={styles.mark}>
          {live ? (
            <Breathing style={[styles.dot, { backgroundColor: colors.ink }]} />
          ) : icon ? (
            <Icon name={icon} size={17} color={failed ? colors.ink : colors.muted} />
          ) : (
            <View style={[styles.dot, { backgroundColor: colors.line }]} />
          )}
        </View>
        {last ? null : <View style={[styles.thread, { backgroundColor: colors.line }]} />}
      </View>
      <View style={[styles.words, last ? null : styles.apart]}>
        <Pressable
          accessibilityRole={more ? "button" : undefined}
          accessibilityLabel={note ? `${title}, ${note}` : title}
          accessibilityState={more ? { expanded: open } : undefined}
          disabled={!more}
          onPress={() => setOpen(!open)}
          hitSlop={{ top: 8, bottom: 8, left: MARK + spacing.md, right: spacing.sm }}
          style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
        >
          <Txt variant="small" color={icon ? "ink" : "muted"} numberOfLines={open ? undefined : 2}>
            {title}
          </Txt>
          {note ? (
            <Txt variant="small" color="muted" numberOfLines={open ? undefined : 2}>
              {note}
            </Txt>
          ) : null}
        </Pressable>
        {open && more ? <More {...more} /> : null}
      </View>
    </View>
  );
}

function More({ prose, command, output }: StepMore) {
  const { colors } = useTheme();
  if (prose) return <Markdown text={prose} />;
  return (
    <View style={[styles.more, { backgroundColor: colors.soft }]}>
      {command ? (
        <Txt variant="small" selectable numberOfLines={LINES} style={styles.mono}>
          {command}
        </Txt>
      ) : null}
      {output ? (
        <Txt
          variant="small"
          color={command ? "muted" : "ink"}
          selectable
          numberOfLines={LINES}
          style={styles.mono}
        >
          {output}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: "row", gap: spacing.md },
  side: { width: MARK, alignItems: "center" },
  mark: { height: MARK, alignItems: "center", justifyContent: "center" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  thread: { flex: 1, width: 1, marginVertical: 3 },
  words: { flex: 1, gap: spacing.sm },
  apart: { paddingBottom: 18 },
  more: { borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14, gap: spacing.sm },
  mono: { fontFamily: fonts.mono },
});
