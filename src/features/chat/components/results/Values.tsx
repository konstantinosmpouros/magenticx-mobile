/** Values by themselves: one, several short ones, or a table of them. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { citationHostname, humaniseName } from "@/core";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Markdown, openLink, Table, tableOf } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";

import { Fold, isLong, More, Quiet } from "./bits";
import { isAddress, useSay } from "./say";

const PARAGRAPH = 160;
const ROWS = 12;

export function Value({ value, name }: { value: unknown; name?: string }) {
  const { colors } = useTheme();
  const say = useSay();
  if (isAddress(value))
    return (
      <Pressable
        accessibilityRole="link"
        hitSlop={8}
        onPress={() => openLink(value)}
        style={({ pressed }) => [styles.link, { opacity: pressed ? 0.5 : 1 }]}
      >
        <Txt numberOfLines={1} style={styles.site}>
          {citationHostname(value)}
        </Txt>
        <Icon name="outside" size={14} color={colors.muted} />
      </Pressable>
    );
  if (typeof value === "string" && (value.length > PARAGRAPH || value.includes("\n")))
    return (
      <Fold long={isLong(value)}>
        <Markdown text={value} />
      </Fold>
    );
  return <Txt selectable>{say(value, name)}</Txt>;
}

export function Chips({ values }: { values: unknown[] }) {
  const { colors } = useTheme();
  const say = useSay();
  return (
    <View style={styles.chips}>
      {values.map((value, index) => (
        <View key={index} style={[styles.chip, { backgroundColor: colors.soft }]}>
          <Txt variant="small">{say(value)}</Txt>
        </View>
      ))}
    </View>
  );
}

type DataTableProps = { columns: string[]; rows: unknown[][]; name?: string };

export function DataTable({ columns, rows, name }: DataTableProps) {
  const { t } = useTranslation();
  const say = useSay();
  const [all, setAll] = useState(false);
  const words = rows.map((row) => columns.map((column, at) => say(row[at], column)));
  return (
    <View style={styles.table}>
      <Quiet>{t("results.rows", { count: rows.length })}</Quiet>
      <Table
        table={tableOf(columns.map(humaniseName), words)}
        name={name && humaniseName(name)}
        most={all ? undefined : ROWS}
      />
      {rows.length > ROWS && !all ? (
        <More onPress={() => setAll(true)}>{t("results.allLines", { count: rows.length })}</More>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
  site: { flexShrink: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderRadius: 12, paddingVertical: 5, paddingHorizontal: 12, maxWidth: "100%" },
  table: { gap: 10 },
});
