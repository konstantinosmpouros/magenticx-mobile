/** A table. Each column takes the room its words need, and together at least the whole width. */
import type { Token, Tokens } from "marked";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, View } from "react-native";

import { fonts, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

import { Txt } from "../Txt";
import { Inline } from "./Inline";
import { INSET, Panel } from "./Panel";
import { wordsOf } from "./read";

const LETTER = 8;
const CODE_LETTER = 8.6;
const CODE_SIDES = 14;
const LINE = 22;
const NARROW = 56;
const WIDE = 210;

const NUMBER = /^[-+−]?[€$£]?\s?[\d.,\s]+\s?(%|€|[kKmM]|ms|s|GB|MB|KB)?$/;

/** How wide its words are in one line, more or less. */
const widthOf = (tokens: Token[] = []): number =>
  tokens.reduce(
    (sum, token) =>
      sum +
      (token.type === "codespan"
        ? wordsOf([token]).length * CODE_LETTER + CODE_SIDES
        : "tokens" in token && token.tokens
          ? widthOf(token.tokens)
          : wordsOf([token]).length * LETTER),
    0,
  );

type TableProps = {
  table: Tokens.Table;
  name?: string;
  /** Only so many of its rows, for now. All of them are copied. */
  most?: number;
};

/** Plain words as a table. */
export const tableOf = (columns: string[], rows: string[][]): Tokens.Table => {
  const cell = (text: string, header: boolean): Tokens.TableCell => ({
    ...{ text, header, align: null },
    tokens: [{ type: "text", raw: text, text, escaped: true }],
  });
  return {
    ...{ type: "table", raw: "", align: columns.map(() => null) },
    header: columns.map((text) => cell(text, true)),
    rows: rows.map((row) => row.map((text) => cell(text, false))),
  };
};

export function Table({ table, name, most }: TableProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [room, setRoom] = useState(0);
  const rows = [table.header, ...table.rows];
  const words = rows.map((row) => row.map(({ tokens }) => wordsOf(tokens).trim()));
  const columns = table.header.map((_cell, column) => {
    const below = words.slice(1).map((row) => row[column] ?? "");
    const longest = Math.max(...rows.map((row) => widthOf(row[column]?.tokens)));
    const numbers = below.some(Boolean) && below.every((cell) => !cell || NUMBER.test(cell));
    return {
      width: Math.min(WIDE, Math.max(NARROW, longest)) + spacing.md,
      align: table.align[column] ?? (numbers ? "right" : "left"),
    } as const;
  });
  const whole = columns.reduce((sum, { width }) => sum + width, 0);
  const wider = Math.max(1, (room - 2 * INSET) / whole);
  return (
    <Panel
      name={name ?? t("markdown.table")}
      copies={words.map((row) => row.join("\t")).join("\n")}
    >
      <ScrollView
        horizontal
        onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.inside}
      >
        <View>
          {rows.slice(0, most && most + 1).map((row, index) => (
            <View
              key={index}
              style={[
                styles.row,
                index > 0 && [styles.under, { borderTopColor: colors.line }],
                index === 0 && styles.head,
              ]}
            >
              {row.map((cell, column) => {
                const { width, align } = columns[column];
                return (
                  <View key={column} style={[styles.cell, { width: width * wider }]}>
                    <Txt
                      variant="small"
                      color={index === 0 ? "muted" : "ink"}
                      selectable
                      style={[
                        styles.words,
                        { textAlign: align },
                        index > 0 && column === 0 && styles.first,
                      ]}
                    >
                      <Inline tokens={cell.tokens} />
                    </Txt>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>
    </Panel>
  );
}

const styles = StyleSheet.create({
  inside: { paddingHorizontal: INSET, paddingBottom: spacing.sm },
  row: { flexDirection: "row", paddingVertical: 10 },
  head: { paddingTop: 0, paddingBottom: spacing.sm },
  under: { borderTopWidth: StyleSheet.hairlineWidth },
  cell: { paddingRight: spacing.md },
  words: { lineHeight: LINE },
  first: { fontFamily: fonts.medium },
});
