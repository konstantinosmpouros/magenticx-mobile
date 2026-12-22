/**
 * One small drawing of the pet (an eye, a mouth, a sparkle) in its own view, so
 * it moves by transform and opacity alone and is never drawn again.
 */
import type { ComponentProps, ReactNode } from "react";
import Animated from "react-native-reanimated";
import Svg from "react-native-svg";

type PetPartProps = {
  /** Points per unit of the 100-wide space it is placed in. */
  unit: number;
  /** Its centre and size in that space. The drawing's own (0, 0) is the centre. */
  x: number;
  y: number;
  width: number;
  height: number;
  style?: ComponentProps<typeof Animated.View>["style"];
  children: ReactNode;
};

export function PetPart({ unit, x, y, width, height, style, children }: PetPartProps) {
  const box = {
    position: "absolute",
    left: (x - width / 2) * unit,
    top: (y - height / 2) * unit,
    width: width * unit,
    height: height * unit,
  } as const;
  return (
    <Animated.View style={[box, style]}>
      <Svg
        width={width * unit}
        height={height * unit}
        viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}
      >
        {children}
      </Svg>
    </Animated.View>
  );
}
