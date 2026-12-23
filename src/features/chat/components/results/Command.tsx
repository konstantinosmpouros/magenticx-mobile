/** A command and what it wrote back: white on black in both themes, as in a terminal. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { executeOutcome, type TimelineToolExecution } from "@/core";
import { colors as palette, radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";

import { argsOf, commandEnd } from "../../steps";
import { Line, Lines, monoStyle, Quiet } from "./bits";
import { iconOf } from "./files";

const COMMAND = { lines: 5, letters: 220 };
const OUTPUT = 14;
const paint = palette.dark;

export function Command({ tool }: { tool: TimelineToolExecution }) {
  const { t } = useTranslation();
  const { mode } = useTheme();
  const [whole, setWhole] = useState(false);
  const [all, setAll] = useState(false);
  const { stdout, stderr, notes, evicted } = executeOutcome(tool);
  const { command: given } = argsOf(tool);
  const command = typeof given === "string" ? given.trim() : "";
  const beginning = command
    .split("\n")
    .slice(0, COMMAND.lines)
    .join("\n")
    .slice(0, COMMAND.letters);
  const output = [stdout, stderr]
    .map((part) => part.replace(/\s+$/, ""))
    .filter(Boolean)
    .join("\n");
  const lines = output.split("\n");
  const end = commandEnd(tool, t);
  /** `Wrote output/a.csv (4 KB), b.csv (1 KB)`: the files it left. */
  const made = notes.flatMap((note) =>
    note.startsWith("Wrote ")
      ? [...note.slice(6).matchAll(/(?:\/conversation\/output\/)?([^\s(]+) \(([^)]+)\)/g)]
      : [],
  );
  return (
    <>
      <View
        style={[
          styles.terminal,
          { backgroundColor: mode === "dark" ? paint.soft : paint.background },
        ]}
      >
        <Txt variant="small" selectable style={[monoStyle, styles.light]}>
          {whole || beginning.length === command.length ? command : `${beginning}…`}
        </Txt>
        {beginning.length < command.length ? (
          <Rest onPress={() => setWhole(!whole)}>
            {t(whole ? "results.less" : "results.wholeCommand")}
          </Rest>
        ) : null}
        {output ? (
          <View style={styles.output}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Txt variant="small" selectable style={[monoStyle, styles.quiet]}>
                {all || lines.length <= OUTPUT ? output : lines.slice(0, OUTPUT - 2).join("\n")}
              </Txt>
            </ScrollView>
            {lines.length > OUTPUT ? (
              <Rest onPress={() => setAll(!all)}>
                {all ? t("results.less") : t("results.allLines", { count: lines.length })}
              </Rest>
            ) : null}
          </View>
        ) : null}
      </View>
      {end ? <Quiet>{end}</Quiet> : null}
      {evicted ? <Quiet>{t("results.cutOutput")}</Quiet> : null}
      {made.length ? (
        <View>
          <Quiet>{t("results.made")}</Quiet>
          <Lines>
            {made.map(([, name, size]) => (
              <Line key={name} icon={iconOf(name)} title={name} end={size} />
            ))}
          </Lines>
        </View>
      ) : null}
      {notes
        .filter((note) => !note.startsWith("Wrote "))
        .map((note) => (
          <Quiet key={note}>{note}</Quiet>
        ))}
    </>
  );
}

function Rest({ children, onPress }: { children: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
    >
      <Txt variant="small" style={styles.light}>
        {children}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  terminal: {
    borderRadius: radius.inner,
    paddingVertical: 16,
    paddingHorizontal: 18,
    gap: spacing.md,
  },
  output: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: paint.muted,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  light: { color: paint.ink },
  quiet: { color: paint.muted },
});
