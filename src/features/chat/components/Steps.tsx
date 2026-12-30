/**
 * The agent's steps, one under the other on one thread: what it did, and under
 * that what came of it. A finished stretch of them stands under one line that
 * counts what was done. A thought opens under itself. What a tool brought has a
 * page of its own, and only when there is more to it than the line says.
 */
import { use, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { FadingLine } from "@/shared/ui/FadingLine";
import { Icon } from "@/shared/ui/Icon";
import { Markdown } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";

import { ServerNames } from "../hooks/useServers";
import { usePlace } from "../look";
import { chainTitle, stepsOf, type Step, type ThinkingBlock } from "../steps";
import { Breathing } from "./Breathing";
import { Drop } from "./Drop";
import { StepMark } from "./StepMark";
import { toolPage } from "./results/toolPage";

const MARK = 20;

type StepsProps = {
  block: ThinkingBlock;
  going: boolean;
  /** Its steps are in view from the start. */
  open: boolean;
  /** What stands over them has said already what was done: only the steps. */
  bare?: boolean;
};

export function Steps({ block, going, open: atFirst, bare = false }: StepsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const serverOf = use(ServerNames);
  const live = going && block.endedAt === undefined;
  // One that ends while it is read stays open.
  const [open, setOpen] = useState(atFirst || live);
  const [seen, setSeen] = useState(open);
  const steps = stepsOf(block, { going, t, serverOf });
  const rows = steps.map((step, index) => (
    <StepRow key={step.id} step={step} last={index === steps.length - 1} />
  ));
  // One step says it all itself.
  if (bare || live || steps.length < 2) return <View>{rows}</View>;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={10}
        onPress={() => {
          setSeen(true);
          setOpen(!open);
        }}
        style={({ pressed }) => [styles.head, { opacity: pressed ? 0.5 : 1 }]}
      >
        <FadingLine pieces={chainTitle(block, { t, serverOf })} />
        <View style={open && styles.turned}>
          <Icon name="chevron" size={16} color={colors.muted} />
        </View>
      </Pressable>
      <Drop open={open}>{seen ? <View style={styles.under}>{rows}</View> : null}</Drop>
    </View>
  );
}

function StepRow({ step, last }: { step: Step; last: boolean }) {
  const { colors } = useTheme();
  const { look } = usePlace();
  const [open, setOpen] = useState(false);
  /** Read only once it was asked for. */
  const [seen, setSeen] = useState(false);
  const { icon, title, note, server, live, failed, prose, tool, about = [] } = step;
  const page = tool && toolPage(tool, use(ServerNames));
  const names = about.map(({ name }) => name).join(", ");
  const onPress = page
    ? () => look({ kind: "page", title, under: server, body: page })
    : () => {
        setSeen(true);
        setOpen(!open);
      };
  const opens = Boolean(page || prose);
  return (
    <Pressable
      accessibilityRole={opens ? "button" : undefined}
      accessibilityLabel={[title, names, note].filter(Boolean).join(", ")}
      accessibilityState={prose ? { expanded: open } : undefined}
      disabled={!opens}
      onPress={onPress}
      style={({ pressed }) => [styles.step, { opacity: pressed ? 0.5 : 1 }]}
    >
      <View style={styles.side}>
        <View style={styles.mark}>
          {live ? (
            <Breathing style={[styles.dot, { backgroundColor: colors.ink }]} />
          ) : icon ? (
            <StepMark step={step} color={failed ? colors.ink : colors.muted} />
          ) : (
            <View style={[styles.dot, { backgroundColor: colors.line }]} />
          )}
        </View>
        {last ? null : <View style={[styles.thread, { backgroundColor: colors.line }]} />}
      </View>
      <View style={[styles.words, last ? null : styles.apart]}>
        <Txt variant="small" color={icon ? "ink" : "muted"} numberOfLines={2}>
          {title}
        </Txt>
        {about.length > 0 ? (
          <View style={styles.about}>
            {about.map((one) => (
              <View key={one.id} style={styles.one}>
                <StepMark step={one} color={colors.muted} size={14} />
                <Txt variant="small" color="muted" numberOfLines={1} style={styles.name}>
                  {one.name}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
        {note ? (
          <Txt variant="small" color="muted" numberOfLines={2}>
            {note}
          </Txt>
        ) : null}
        {prose ? (
          <Drop open={open}>
            {seen ? (
              <View style={styles.prose}>
                <Markdown text={prose} small />
              </View>
            ) : null}
          </Drop>
        ) : null}
      </View>
      {opens ? (
        <View style={[styles.mark, open && styles.turned]}>
          <Icon name={page ? "next" : "chevron"} size={16} color={colors.muted} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 5 },
  under: { paddingTop: spacing.md },
  step: { flexDirection: "row", gap: spacing.md },
  side: { width: MARK, alignItems: "center" },
  mark: { height: MARK, alignItems: "center", justifyContent: "center" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  thread: { flex: 1, width: 1, marginVertical: 3 },
  words: { flex: 1 },
  apart: { paddingBottom: 18 },
  about: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.md, rowGap: 2 },
  one: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%" },
  name: { flexShrink: 1 },
  prose: { paddingTop: spacing.sm },
  turned: { transform: [{ rotate: "180deg" }] },
});
