/**
 * The magenticX pet: a glass orb with a face that idles, listens, thinks, talks
 * and reacts. The app's own drawing of the platform's companion
 * (agentic_ui/src/shared/ui/companion.tsx), with the same proportions.
 *
 * Built by hand because no ready-made component draws a character: the body is
 * the artwork moved by a shader, the face and the effects are small vector
 * drawings, and one clock on the UI thread moves them all (usePetMotion).
 *
 * It is decoration: screen readers skip it, and what holds it has the label.
 */
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion } from "react-native-reanimated";

import type { CompanionState } from "@/core";

import { LiquidBody } from "./LiquidBody";
import { PetHalo, PetMutedMic, PetShadow, PetSparkles } from "./PetEffects";
import { PetFace } from "./PetFace";
import { degrees } from "../degrees";
import { bodyAt } from "./petMotion";
import { useGaze } from "./useGaze";
import { useAppInFront, usePetMotion } from "./usePetMotion";

export type PetProps = {
  state?: CompanionState;
  /** The edge of its box. The body takes 70% of it, the rest is room to move. */
  size: number;
  /** A soft light in its own colours behind it. It reaches a little past the box. */
  glow?: boolean;
  /** Something else carries it: no floating, hopping or shadow of its own. */
  carried?: boolean;
};

export function Pet({ state = "idle", size, glow = false, carried = false }: PetProps) {
  const still = useReducedMotion();
  const running = useAppInFront() && !still;
  const motion = usePetMotion(state, still, running, carried);
  const gaze = useGaze(state, running);

  const unit = size / 100;
  const body = size * 0.7;
  const { time, pose } = motion;
  const move = useAnimatedStyle(() => {
    const { x, y, tilt, scaleX, scaleY } = bodyAt(time.get(), pose.get());
    return {
      transform: [
        { translateX: (x * body) / 100 },
        { translateY: (y * body) / 100 },
        { rotate: degrees(tilt) },
        { scaleX },
        { scaleY },
      ],
    };
  });

  return (
    <View
      style={{ width: size, height: size }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      testID="pet"
    >
      {glow ? <PetHalo unit={unit} motion={motion} /> : null}
      <PetShadow unit={unit} motion={motion} />
      <Animated.View
        style={[
          { position: "absolute", left: 15 * unit, top: 14 * unit, width: body, height: body },
          move,
        ]}
      >
        <LiquidBody size={body} liquid={motion.liquid} />
        <PetFace size={body} motion={motion} gaze={gaze} />
      </Animated.View>
      <PetSparkles unit={unit} motion={motion} />
      <PetMutedMic unit={unit} motion={motion} />
    </View>
  );
}
