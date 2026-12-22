/** Exactly what the agent will do, word for word: nobody can say yes to what they cannot read. */
import { StyleSheet, View } from "react-native";

import type { ApprovalField, ApprovalSummary } from "@/core";
import { fonts, radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Markdown } from "@/shared/ui/Markdown";
import { Txt } from "@/shared/ui/Txt";

export function RequestDetail({ summary }: { summary: ApprovalSummary }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.sheet, { backgroundColor: colors.soft }]}>
      {summary.note ? <Txt selectable>{summary.note}</Txt> : null}
      {summary.fields.map((field, index) => (
        <Field key={`${index} ${field.label}`} field={field} />
      ))}
    </View>
  );
}

function Field({ field }: { field: ApprovalField }) {
  const label = field.label ? (
    <Txt variant="small" color="muted" style={field.kind === "text" && styles.label}>
      {field.label}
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
  return (
    <View style={styles.block}>
      {label}
      {field.kind === "markdown" ? (
        <Markdown text={field.value} />
      ) : field.kind === "code" ? (
        // It wraps: a command with its end out of sight is not one that was read.
        <Txt variant="small" selectable style={styles.mono}>
          {field.value}
        </Txt>
      ) : (
        <Txt selectable>{field.value}</Txt>
      )}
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
  label: { minWidth: 56 },
  value: { flex: 1, fontFamily: fonts.medium },
  block: { gap: 6 },
  mono: { fontFamily: fonts.mono },
});
