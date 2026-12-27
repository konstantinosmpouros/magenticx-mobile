/** The months of a long list: a line each, and under the open ones what they hold. The page rolls as one. */
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import type { MonthCount } from "@/core";
import { radius, spacing, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/ui/Button";
import { Icon } from "@/shared/ui/Icon";
import { LoadState } from "@/shared/ui/LoadState";
import { Txt } from "@/shared/ui/Txt";

import { isOpen, keyOf, type MonthList } from "../monthList";
import { useDay } from "./parts";

type MonthsProps<All, Row extends { id: string }> = {
  list: MonthList<All, Row>;
  months: MonthCount[];
  group?: string;
  draw: (row: Row) => ReactNode;
};

export function Months<All, Row extends { id: string }>({
  list,
  months,
  group = "",
  draw,
}: MonthsProps<All, Row>) {
  const { query, turned } = list.useNow();
  return months.map(({ month, count }, place) => (
    <Month
      key={`${query} ${keyOf(month, group)}`}
      open={isOpen({ query, turned }, keyOf(month, group), place)}
      {...{ list, month, count, group, draw }}
    />
  ));
}

type MonthProps<All, Row extends { id: string }> = MonthCount &
  Required<Omit<MonthsProps<All, Row>, "months">> & { open: boolean };

function Month<All, Row extends { id: string }>({
  list,
  month,
  count,
  group,
  open,
  draw,
}: MonthProps<All, Row>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const day = useDay();
  const key = keyOf(month, group);
  const brought = list.useNow((now) => now.brought[key]);
  const missing = open && !brought;
  useEffect(() => {
    if (missing) void list.bring(month, group);
  }, [missing, list, month, group]);

  // The platform counts its months in UTC.
  const title = day(`${month}-01T00:00:00Z`, {
    ...{ day: undefined, month: "long", year: "numeric", timeZone: "UTC" },
  });
  const { rows = [], state = "loading", more = false } = brought ?? {};
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${count}`}
        accessibilityState={{ expanded: open }}
        onPress={() => list.turn(key, !open)}
        style={({ pressed }) => [styles.head, { opacity: pressed ? 0.5 : 1 }]}
      >
        <Txt variant="label">{title}</Txt>
        <Txt variant="small" color="muted" style={styles.count}>
          {String(count)}
        </Txt>
        <View style={open ? styles.up : null}>
          <Icon name="chevron" size={18} color={colors.muted} />
        </View>
      </Pressable>
      {open && rows.length > 0 ? (
        <View style={[styles.box, { backgroundColor: colors.soft }]}>{rows.map(draw)}</View>
      ) : null}
      {open && state !== "ready" ? (
        <View style={styles.note}>
          <LoadState state={state} onRetry={() => void list.bring(month, group)} />
        </View>
      ) : null}
      {open && state === "ready" && more && rows.length < count ? (
        <View style={styles.more}>
          <Button
            quiet
            label={t("settings.months.more")}
            onPress={() => void list.bring(month, group)}
          />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  head: {
    minHeight: TOUCH + 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    marginTop: 4,
  },
  count: { flex: 1 },
  up: { transform: [{ rotate: "180deg" }] },
  box: { borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 6 },
  note: { paddingHorizontal: 10, paddingVertical: spacing.sm },
  more: { flexDirection: "row", paddingTop: 10 },
});
