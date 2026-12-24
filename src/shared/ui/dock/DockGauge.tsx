/** A ring in the open bar that fills as the conversation takes up the room there is for it. */
import { Pressable, StyleSheet } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { useTheme } from "@/shared/theme/useTheme";

import type { DockComposer } from "./dockStore";
import { BUTTON } from "./geometry";

const SIZE = 20;
const LINE = 2.6;
const REACH = (SIZE - LINE) / 2;
const ROUND = 2 * Math.PI * REACH;

type DockGaugeProps = Pick<NonNullable<DockComposer["gauge"]>, "share" | "label"> & {
  onPress: () => void;
};

export function DockGauge({ share, label, onPress }: DockGaugeProps) {
  const { colors } = useTheme();
  const ring = {
    ...{ cx: SIZE / 2, cy: SIZE / 2, r: REACH, fill: "none" },
    ...{ stroke: colors.onInk, strokeWidth: LINE },
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6 }}
      style={({ pressed }) => [styles.button, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Svg width={SIZE} height={SIZE}>
        <Circle {...ring} strokeOpacity={0.28} />
        <Circle
          {...ring}
          strokeLinecap="round"
          strokeDasharray={`${ROUND * Math.min(1, Math.max(0.02, share))} ${ROUND}`}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: BUTTON, height: BUTTON, alignItems: "center", justifyContent: "center" },
});
