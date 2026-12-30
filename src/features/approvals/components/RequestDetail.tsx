/** Exactly what the agent will do, word for word: nobody can say yes to what they cannot read. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import type { ApprovalField, ApprovalSummary } from "@/core";
import { fonts, radius, spacing, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Markdown } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";
import { dotted } from "@/shared/ui/waiting";

import { beginningOf } from "../reading";

type RequestDetailProps = {
  summary: ApprovalSummary;
  /** Open one of its values on a page of its own, by its place among them. */
  onRead: (field: number) => void;
};

export function RequestDetail({ summary, onRead }: RequestDetailProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.sheet, { backgroundColor: colors.soft }]}>
      {summary.note ? <Txt selectable>{summary.note}</Txt> : null}
      {summary.fields.map((field, index) => (
        <Field key={`${index} ${field.label}`} field={field} onRead={() => onRead(index)} />
      ))}
    </View>
  );
}

function Field({ field, onRead }: { field: ApprovalField; onRead: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const label = field.label ? (
    <Txt variant="small" color="muted" style={field.kind === "text" && styles.label}>
      {dotted(field.label)}
    </Txt>
  ) : null;
  if (field.kind === "text")
    return (
      <View style={styles.row}>
        {label}
        <Txt variant="small" selectable style={[styles.value, field.mono && styles.mono]}>
          {field.value}
        </Txt>
      </View>
    );
  const beginning = beginningOf(field);
  const value = beginning?.text ?? field.value;
  return (
    <View style={styles.block}>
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
  value: { flex: 1, fontFamily: fonts.medium },
  block: { gap: 6 },
  mono: { fontFamily: fonts.mono },
  more: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: TOUCH },
  strong: { fontFamily: fonts.medium },
});
