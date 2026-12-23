/**
 * A name, a path or a command inside a sentence, on a round ground of its own. A tap copies it.
 *
 * The phone cannot round the ground of letters in a line, so each stands in the line as a
 * small box. A long one is cut in pieces that touch: the line breaks between them, and only
 * its two ends are round.
 */
import { use } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text } from "react-native";

import { fonts, radius, typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

import { Finding, Found } from "../Found";
import { piecesOf } from "./code";
import { useChipGround } from "./draw";
import { useCopy } from "./useCopy";

const HEIGHT = 22;
const SIDE = 6;

type CodeWordProps = {
  children: string;
  /** Within a link or a drawing of its own: only the letters. */
  bare?: boolean;
};

export function CodeWord({ children, bare = false }: CodeWordProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const copy = useCopy();
  const ground = useChipGround();
  const finding = use(Finding).trim() !== "";
  // What is looked for may lie across two pieces.
  if (bare || finding)
    return (
      <Text style={styles.letters}>
        <Found>{children}</Found>
      </Text>
    );
  const pieces = piecesOf(children);
  return pieces.map((piece, index) => {
    const first = index === 0;
    const last = index === pieces.length - 1;
    return (
      <Pressable
        key={index}
        accessible={first}
        accessibilityRole="button"
        accessibilityLabel={children}
        accessibilityHint={t("markdown.copy")}
        importantForAccessibility={first ? "yes" : "no"}
        hitSlop={8}
        onPress={() => copy(children)}
        style={({ pressed }) => [
          styles.piece,
          first && styles.first,
          last && styles.last,
          { backgroundColor: pressed ? colors.line : colors[ground] },
        ]}
      >
        <Text style={[styles.letters, styles.line, { color: colors.ink }]}>
          {piece.replace(/ /g, "\u00a0")}
        </Text>
      </Pressable>
    );
  });
}

const styles = StyleSheet.create({
  piece: {
    height: HEIGHT,
    justifyContent: "center",
    // Text sets it on the line of its letters. This brings it to their middle.
    transform: [{ translateY: 5 }],
  },
  first: {
    paddingLeft: SIDE,
    borderTopLeftRadius: radius.mark,
    borderBottomLeftRadius: radius.mark,
  },
  last: {
    paddingRight: SIDE,
    borderTopRightRadius: radius.mark,
    borderBottomRightRadius: radius.mark,
  },
  letters: { fontFamily: fonts.mono, fontSize: typography.small.fontSize },
  line: { lineHeight: HEIGHT - 2 },
});
