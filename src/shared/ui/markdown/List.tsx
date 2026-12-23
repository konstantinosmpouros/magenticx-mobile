/** A list: points that change with their depth, numbers in one line, and tasks with a box each. */
import type { Token, Tokens } from "marked";
import { memo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

import { Icon } from "../Icon";
import { Txt } from "../Txt";

const LINE = 24;
const POINT = 6;
const BOX = 20;

type ListProps = {
  list: Tokens.List;
  /** The addresses its links may name. */
  links: string;
  /** How many lists it is inside of. */
  depth: number;
  draw: (tokens: Token[]) => ReactNode;
};

export function List({ list, links, depth, draw }: ListProps) {
  const from = Number(list.start || 1);
  const digits = String(from + list.items.length - 1).length;
  return (
    <View style={styles.list}>
      {list.items.map((item, index) => (
        <Item
          key={index}
          item={item}
          number={list.ordered ? from + index : null}
          digits={digits}
          links={links}
          depth={depth}
          draw={draw}
        />
      ))}
    </View>
  );
}

type ItemProps = Omit<ListProps, "list"> & {
  item: Tokens.ListItem;
  number: number | null;
  /** Of the longest number, so all of them stand in one line. */
  digits: number;
};

/** A long list is one block: while it is written, its earlier items stay as they were drawn. */
const isSame = (before: ItemProps, now: ItemProps): boolean =>
  before.item.raw === now.item.raw &&
  before.number === now.number &&
  before.digits === now.digits &&
  before.links === now.links &&
  before.depth === now.depth;

const Item = memo(function Item({ item, number, digits, depth, draw }: ItemProps) {
  return (
    <View style={styles.item}>
      {item.task ? (
        <Box done={item.checked === true} />
      ) : number !== null ? (
        <Txt color="muted" style={[styles.number, { minWidth: 9 * digits + 6 }]}>
          {`${number}.`}
        </Txt>
      ) : (
        <Point depth={depth} />
      )}
      <View style={styles.words}>{draw(item.tokens)}</View>
    </View>
  );
}, isSame);

function Point({ depth }: { depth: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.mark}>
      <View
        style={
          depth === 0
            ? [styles.point, { backgroundColor: colors.muted }]
            : depth === 1
              ? [styles.point, styles.ring, { borderColor: colors.muted }]
              : [styles.dash, { backgroundColor: colors.muted }]
        }
      />
    </View>
  );
}

function Box({ done }: { done: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={t(done ? "markdown.done" : "markdown.open")}
      style={[
        styles.box,
        done ? { backgroundColor: colors.ink } : [styles.ring, { borderColor: colors.muted }],
      ]}
    >
      {done ? <Icon name="check" size={13} color={colors.onInk} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  item: { flexDirection: "row", gap: spacing.sm + 2 },
  words: { flex: 1, gap: spacing.sm },
  number: { textAlign: "right" },
  mark: { width: POINT + 2, height: LINE, alignItems: "center", justifyContent: "center" },
  point: { width: POINT, height: POINT, borderRadius: POINT / 2 },
  ring: { borderWidth: 1.5 },
  dash: { width: POINT + 1, height: 1.5, borderRadius: 1 },
  box: {
    width: BOX,
    height: BOX,
    marginVertical: (LINE - BOX) / 2,
    borderRadius: radius.mark - 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
