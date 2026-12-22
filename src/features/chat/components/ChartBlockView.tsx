/**
 * A chart an agent drew. A few bars of one measure are drawn as blocks with the
 * largest in ink; every other chart shows its numbers as a list, so nothing the
 * agent sent is lost.
 */
import { StyleSheet, View } from "react-native";

import type { ChartBlock } from "@/core";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";

const HEIGHT = 190;
const MAX_BARS = 5;
/** Room for a bar's number and name, however small its value. */
const MIN_BAR = 72;

type Bar = { label: string; value: number };

/** The bars of a chart this simple, or null when it needs the list. */
export function simpleBars(chart: ChartBlock): Bar[] | null {
  const [series, ...others] = chart.series;
  if (chart.chartType !== "bar" || !series || others.length > 0) return null;
  if (chart.data.length < 2 || chart.data.length > MAX_BARS) return null;
  const bars: Bar[] = [];
  for (const row of chart.data) {
    const value = row[series.key];
    if (typeof value !== "number" || value < 0) return null;
    bars.push({ label: String(row[chart.xKey] ?? ""), value });
  }
  return bars;
}

export function ChartBlockView({ chart }: { chart: ChartBlock }) {
  const { colors } = useTheme();
  const bars = simpleBars(chart);
  const unit = chart.series[0]?.label ?? "";
  if (bars) {
    const largest = Math.max(...bars.map((bar) => bar.value), 1);
    const spoken = bars.map((bar) => `${bar.label} ${bar.value} ${unit}`).join(", ");
    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${chart.title}: ${spoken}`}
        style={styles.figure}
      >
        <Txt variant="small" color="muted">
          {chart.title}, {unit}
        </Txt>
        <View style={styles.bars}>
          {bars.map((bar, index) => {
            const top = bar.value === largest;
            const height = Math.max(MIN_BAR, (bar.value / largest) * HEIGHT);
            return (
              <View
                key={index}
                style={[styles.bar, { height, backgroundColor: top ? colors.ink : colors.soft }]}
              >
                <Txt
                  color={top ? "onInk" : "ink"}
                  variant="heading"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {bar.value}
                </Txt>
                <Txt variant="small" color={top ? "onInk" : "ink"} numberOfLines={1}>
                  {bar.label}
                </Txt>
              </View>
            );
          })}
        </View>
      </View>
    );
  }
  return (
    <View style={styles.figure}>
      <Txt variant="label">{chart.title}</Txt>
      {chart.data.map((row, index) => (
        <View key={index} style={[styles.row, { borderBottomColor: colors.line }]}>
          <Txt variant="small" style={styles.name}>
            {String(row[chart.xKey] ?? "")}
          </Txt>
          <Txt variant="small" color="muted" style={styles.numbers}>
            {chart.series.map((item) => `${item.label} ${row[item.key] ?? "–"}`).join("\n")}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  figure: { gap: spacing.sm, marginVertical: spacing.sm },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 6, height: HEIGHT },
  bar: {
    flex: 1,
    borderRadius: radius.inner,
    paddingVertical: 12,
    paddingHorizontal: 14,
    justifyContent: "space-between",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: { flexShrink: 1 },
  numbers: { textAlign: "right" },
});
