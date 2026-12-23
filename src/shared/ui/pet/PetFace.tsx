/**
 * The pet's face, in the body's 100x100 space. Every shape an eye or the mouth
 * can take is always there; the pose says how much of each shows, so one mood
 * melts into the next.
 */
import type { ComponentProps } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from "react-native-reanimated";
import { Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { PET_COLORS } from "./petColors";
import { keyframes, loopAt, type PetPose } from "./petMotion";
import { PetPart } from "./PetPart";
import type { Gaze } from "./useGaze";
import type { PetMotion } from "./usePetMotion";

/** Where the two eyes are, and the open eye itself. */
const EYES = [37, 63];
const EYE = { x: -6.5, y: -10.5, width: 13, height: 21, rx: 6.5 };
const LINE = { fill: "none", stroke: PET_COLORS.eye, strokeLinecap: "round" } as const;

/** The mouth while it says nothing. One object, for the same reason as in PetEffects. */
const SILENT = { opacity: 0, transform: [{ scaleX: 0.4 }, { scaleY: 0.4 }] };

type ShapeProps = Omit<ComponentProps<typeof PetPart>, "style"> & {
  pose: SharedValue<PetPose>;
  /** The number of the pose that says how much of it shows, 0 to 1. */
  shows: keyof PetPose;
};

/** A shape that grows in and fades in as its mood comes. */
function Shape({ pose, shows, ...part }: ShapeProps) {
  const style = useAnimatedStyle(() => {
    const shown = pose.get()[shows];
    return {
      opacity: Math.min(1, Math.max(0, shown)),
      transform: [{ scale: 0.5 + 0.5 * shown }],
    };
  });
  return <PetPart {...part} style={style} />;
}

export function PetFace({ size, motion, gaze }: { size: number; motion: PetMotion; gaze: Gaze }) {
  const { time, pose, still } = motion;
  const unit = size / 100;

  const look = useAnimatedStyle(() => ({
    transform: [
      { translateX: (pose.get().eyesX + gaze.x.get()) * unit },
      { translateY: (pose.get().eyesY + gaze.y.get()) * unit },
    ],
  }));
  // Waking: the lids open, droop, then open for good. Apart from the eyes, which would otherwise
  // follow the clock in every other mood too.
  const lids = useDerivedValue(() => {
    const { drowsy } = pose.get();
    if (still || drowsy < 0.01) return 1;
    const at = loopAt(time.get(), 2.2);
    return 1 + drowsy * (keyframes(at, [0, 0.3, 0.42, 0.72, 1], [0.12, 0.55, 0.2, 1, 1]) - 1);
  });
  const open = useAnimatedStyle(() => {
    const { eyesOpen, eyeScaleX, eyeScaleY } = pose.get();
    const lid = (1 - 0.9 * gaze.blink.get()) * lids.get();
    return {
      opacity: Math.min(1, Math.max(0, eyesOpen)),
      transform: [{ scaleX: eyeScaleX }, { scaleY: eyeScaleY * lid }],
    };
  });
  const talk = useAnimatedStyle(() => {
    const shown = pose.get().mouthTalk;
    if (shown < 0.01) return SILENT;
    const at = loopAt(time.get(), 1.3);
    const stops = [0, 0.18, 0.34, 0.55, 0.74, 0.88, 1];
    const wide = still ? 1 : keyframes(at, stops, [0.9, 1, 0.85, 1.05, 0.9, 1, 0.9]);
    const tall = still ? 1 : keyframes(at, stops, [0.5, 1.5, 0.7, 1.8, 0.8, 1.25, 0.5]);
    return {
      opacity: Math.min(1, shown),
      transform: [{ scaleX: wide * shown }, { scaleY: tall * shown }],
    };
  });
  const shape = { unit, pose };

  return (
    <>
      <Shape {...shape} shows="blush" x={50} y={60} width={68} height={14}>
        <Defs>
          <RadialGradient id="pet-blush">
            <Stop offset="0.3" stopColor={PET_COLORS.pink} stopOpacity={0.8} />
            <Stop offset="1" stopColor={PET_COLORS.pink} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={-23} rx={10} ry={6.4} fill="url(#pet-blush)" />
        <Ellipse cx={23} rx={10} ry={6.4} fill="url(#pet-blush)" />
      </Shape>
      <Shape {...shape} shows="brows" x={50} y={30.5} width={42} height={8}>
        <Path {...LINE} strokeWidth={2.4} d="M -19 2 Q -13 0.5 -7 -2 M 7 -2 Q 13 0.5 19 2" />
      </Shape>

      <Animated.View style={[StyleSheet.absoluteFill, look]}>
        {EYES.map((x) => (
          <PetPart key={x} unit={unit} x={x} y={46} width={19} height={27} style={open}>
            <Defs>
              <LinearGradient id="pet-eye" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={PET_COLORS.eye} />
                <Stop offset="1" stopColor={PET_COLORS.eyeLow} />
              </LinearGradient>
            </Defs>
            {/* Two faint rims instead of a blur: the eyes glow without a filter. */}
            <Rect {...EYE} fill="none" stroke={PET_COLORS.eye} strokeWidth={5} opacity={0.1} />
            <Rect {...EYE} fill="none" stroke={PET_COLORS.eye} strokeWidth={2.4} opacity={0.22} />
            <Rect {...EYE} fill="url(#pet-eye)" />
          </PetPart>
        ))}
        {EYES.map((x) => (
          <Shape key={x} {...shape} shows="eyesSmiling" x={x} y={46.5} width={18} height={9}>
            <Path {...LINE} strokeWidth={3.2} d="M -7 2.5 Q 0 -7.5 7 2.5" />
          </Shape>
        ))}
        {EYES.map((x) => (
          <Shape key={x} {...shape} shows="eyesClosed" x={x} y={47} width={18} height={7}>
            <Path {...LINE} strokeWidth={2.6} d="M -7 -1.5 Q 0 4.5 7 -1.5" />
          </Shape>
        ))}
      </Animated.View>

      <PetPart unit={unit} x={50} y={65} width={14} height={8} style={talk}>
        <Rect x={-5.5} y={-2.75} width={11} height={5.5} rx={2.75} fill={PET_COLORS.eye} />
      </PetPart>
      <Shape {...shape} shows="mouthO" x={50} y={65} width={8} height={9}>
        <Ellipse rx={3.6} ry={4.4} fill={PET_COLORS.eye} />
      </Shape>
      <Shape {...shape} shows="mouthSmile" x={50} y={64.6} width={17} height={7}>
        <Path {...LINE} strokeWidth={2.6} d="M -6.5 -1.6 Q 0 4.9 6.5 -1.6" />
      </Shape>
      <Shape {...shape} shows="mouthFrown" x={50} y={66} width={16} height={7}>
        <Path {...LINE} strokeWidth={2.6} d="M -6 1.5 Q 0 -4.5 6 1.5" />
      </Shape>
      <Shape {...shape} shows="mouthZip" x={50} y={65} width={17} height={7}>
        <Path {...LINE} strokeWidth={1.8} d="M -7 0 H 7 M -3.5 -2 V 2 M 0 -2 V 2 M 3.5 -2 V 2" />
      </Shape>
    </>
  );
}
