/**
 * The pet's body as a still image, with the dark patch the shader would draw
 * behind the face. Shown where the liquid does not run: while it loads, on a
 * very small pet, and on web, which is only the preview on a computer.
 */
import { Image, StyleSheet, View } from "react-native";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";

import { PET_COLORS } from "./petColors";
import type { LiquidFrame } from "./usePetMotion";
import type { SharedValue } from "react-native-reanimated";

export type BodyProps = { size: number; liquid: SharedValue<LiquidFrame> };

export function StillBody({ size }: BodyProps) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image
        source={require("@/assets/images/pet.webp")}
        // The shader draws the artwork at the same 95%.
        style={{ width: size, height: size, transform: [{ scale: 0.95 }] }}
      />
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="pet-calm">
            <Stop offset="0.42" stopColor={PET_COLORS.calm} stopOpacity={0.86} />
            <Stop offset="1" stopColor={PET_COLORS.calm} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={50} cy={53} rx={34} ry={28} fill="url(#pet-calm)" />
      </Svg>
    </View>
  );
}
