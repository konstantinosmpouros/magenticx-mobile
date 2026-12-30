/** Exactly what the agent will do, word for word: nobody can say yes to what they cannot read. */
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { fonts, radius, spacing, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Markdown } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";
import { dotted, type RequestField, type RequestSummary } from "@/shared/ui/waiting";

import { beginningOf } from "../reading";

type RequestDetailProps = {
  summary: RequestSummary;
  /** Open one of its values on a page of its own, by its place among them. */
  onRead: (field: number) => void;
};

export function RequestDetail({ summary, onRead }: RequestDetailProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.sheet, { backgroundColor: colors.soft }]}>
      {summary.note ? <Txt selectable>{summary.note}</Txt> : null}
      {summary.fields.map((field, index) => (
        <Fragment key={`${index} ${field.label}`}>
          {field.group && field.group !== summary.fields[index - 1]?.group ? (
            <Txt variant="small" style={styles.strong}>
              {field.group}
            </Txt>
          ) : null}
          <Field field={field} onRead={() => onRead(index)} />
        </Fragment>
      ))}
    </View>
  );
}

/** A link or a code cut in the middle cannot be read: it takes the full width under its name. */
const isWide = (value: string): boolean => value.split(/\s/).some((word) => word.length > 28);

function Field({ field, onRead }: { field: RequestField; onRead: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const inline = field.kind === "text" && !isWide(field.value);
  const inside = field.group ? styles.inside : undefined;
  const label = field.label ? (
    <Txt variant="small" color="muted" style={inline && [styles.label, inside]}>
      {dotted(field.label)}
    </Txt>
  ) : null;
  if (field.kind === "text") {
    const row = (
      <View style={inline ? styles.row : [styles.block, inside]}>
        {label}
        <Txt
          variant="small"
          selectable={!field.files}
          textBreakStrategy="simple"
          style={[inline && styles.value, styles.strong, field.mono && styles.mono]}
        >
          {field.value}
        </Txt>
        {field.files ? <Icon name="next" size={18} color={colors.ink} /> : null}
      </View>
    );
    if (!field.files) return row;
    return (
      <Pressable
        accessibilityRole="button"
        hitSlop={8}
        onPress={onRead}
        style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
      >
        {row}
      </Pressable>
    );
  }
  const beginning = beginningOf(field);
  const value = beginning?.text ?? field.value;
  return (
    <View style={[styles.block, inside]}>
      {label}
      {field.kind === "markdown" ? (
        <Markdown text={value} />
      ) : field.kind === "code" ? (
        // It wraps: a command with its end out of sight is not one that was read.
        <Txt variant="small" selectable style={styles.mono}>
          {value}
        </Txt>
      ) : (
        <Txt selectable>{value}</Txt>
      )}
      {beginning ? (
        <Pressable
          accessibilityRole="button"
          onPress={onRead}
          style={({ pressed }) => [styles.more, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Txt variant="small" style={styles.strong}>
            {beginning.lines > 1 ? t("markdown.all", { count: beginning.lines }) : t("results.all")}
          </Txt>
          <Icon name="next" size={16} color={colors.ink} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    marginTop: 20,
    paddingHorizontal: 22,
    paddingVertical: 20,
    borderRadius: radius.card,
    gap: spacing.md,
  },
  row: { flexDirection: "row", gap: 14 },
  // One column for all of them, whatever the names: then the values can be read down.
  label: { width: "34%" },
  value: { flex: 1 },
  // The name of a part steps in, its value stays in the column of the others.
  inside: { paddingLeft: 12 },
  block: { gap: 6 },
  mono: { fontFamily: fonts.mono },
  more: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: TOUCH },
  strong: { fontFamily: fonts.medium },
});
