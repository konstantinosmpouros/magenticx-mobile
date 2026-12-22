/**
 * What is around the body, in the pet's own 100x100 box: the halo and the floor
 * shadow behind it, the happy sparkles and the muted mic in front. Soft edges are
 * gradients, never blurs: a blur is drawn again on every frame.
 */
import { useAnimatedStyle } from "react-native-reanimated";
import { Circle, Defs, Ellipse, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { degrees } from "../degrees";
import { PET_COLORS } from "./petColors";
import { hopHeight, keyframes, loopAt, wave } from "./petMotion";
import { PetPart } from "./PetPart";
import type { PetMotion } from "./usePetMotion";

type EffectProps = { unit: number; motion: PetMotion };

const GLOWS = [
  { color: PET_COLORS.violet, x: 0, y: 0 },
  { color: PET_COLORS.royal, x: 5, y: -2 },
  { color: PET_COLORS.pink, x: -5, y: 2 },
];

/** The artwork's three colours, soft lights behind the body that turn slowly together. */
export function PetHalo({ unit, motion: { time, pose } }: EffectProps) {
  const style = useAnimatedStyle(() => {
    const { glow, glowBeat } = pose.get();
    const beat = keyframes(loopAt(time.get(), 1.6), [0, 0.4, 1], [0, 1, 0]);
    return {
      opacity: glow,
      transform: [
        { rotate: degrees(loopAt(time.get(), 16) * 360) },
        { scale: 1 + glowBeat * beat },
      ],
    };
  });
  return (
    <PetPart unit={unit} x={50} y={49} width={98} height={98} style={style}>
      <Defs>
        {GLOWS.map(({ color }) => (
          <RadialGradient key={color} id={`pet-glow-${color.slice(1)}`}>
            <Stop offset="0.6" stopColor={color} stopOpacity={0.42} />
            <Stop offset="0.8" stopColor={color} stopOpacity={0.15} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      {GLOWS.map(({ color, x, y }) => (
        <Circle key={color} cx={x} cy={y} r={43} fill={`url(#pet-glow-${color.slice(1)})`} />
      ))}
    </PetPart>
  );
}

/** A soft light on the floor, smaller as the body rises. */
export function PetShadow({ unit, motion: { time, pose } }: EffectProps) {
  const style = useAnimatedStyle(() => {
    const { shadow, float, hop } = pose.get();
    const risen = 1 - 0.025 * float * wave(loopAt(time.get(), 3.6));
    return {
      opacity: Math.min(1, Math.max(0, shadow)),
      transform: [{ scale: risen * (1 - 0.35 * hop * hopHeight(time.get())) }],
    };
  });
  return (
    <PetPart unit={unit} x={50} y={88.5} width={44} height={7} style={style}>
      <Defs>
        <RadialGradient id="pet-shadow">
          <Stop offset="0" stopColor={PET_COLORS.violet} stopOpacity={0.45} />
          <Stop offset="0.6" stopColor={PET_COLORS.royal} stopOpacity={0.18} />
          <Stop offset="1" stopColor={PET_COLORS.royal} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse rx={22} ry={3.5} fill="url(#pet-shadow)" />
    </PetPart>
  );
}

const SPARKLES = [
  { x: 17, y: 24, size: 10, color: PET_COLORS.violet, delay: 0 },
  { x: 84, y: 20, size: 7.5, color: PET_COLORS.pink, delay: 0.5 },
  { x: 88, y: 62, size: 6, color: PET_COLORS.violet, delay: 1 },
  { x: 12, y: 60, size: 7, color: PET_COLORS.pink, delay: 1.4 },
];

/** Happy: four sparkles around the head, twinkling at different times. */
export function PetSparkles(props: EffectProps) {
  return SPARKLES.map((sparkle) => <Sparkle key={sparkle.delay} {...props} {...sparkle} />);
}

function Sparkle({
  unit,
  motion: { time, pose, still },
  x,
  y,
  size,
  color,
  delay,
}: EffectProps & (typeof SPARKLES)[number]) {
  const style = useAnimatedStyle(() => {
    const shown = Math.min(1, pose.get().sparkles);
    // Hidden, it must not change from frame to frame: a view that stays the same costs nothing.
    if (shown < 0.01) return { opacity: 0, transform: [{ scale: 0.2 }, { rotate: "0deg" }] };
    if (still) return { opacity: shown, transform: [{ scale: 1 }, { rotate: "0deg" }] };
    const at = loopAt(time.get(), 1.9, delay);
    const stops = [0, 0.35, 0.6, 1];
    return {
      opacity: shown * keyframes(at, stops, [0, 1, 0, 0]),
      transform: [
        { scale: keyframes(at, stops, [0.2, 1, 0.4, 0.2]) },
        { rotate: degrees(keyframes(at, stops, [0, 45, 90, 90])) },
      ],
    };
  });
  return (
    <PetPart unit={unit} x={x} y={y} width={size} height={size} style={style}>
      <Path
        fill={color}
        scale={size / 10}
        d="M0 -5 C0.8 -0.8 0.8 -0.8 5 0 C0.8 0.8 0.8 0.8 0 5 C-0.8 0.8 -0.8 0.8 -5 0 C-0.8 -0.8 -0.8 -0.8 0 -5 Z"
      />
    </PetPart>
  );
}

/** Muted: a small mic with a line through it, at the top right. */
export function PetMutedMic({ unit, motion: { pose } }: EffectProps) {
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, pose.get().mic)) }));
  const line = { fill: "none", stroke: PET_COLORS.violet, strokeWidth: 1.6 } as const;
  return (
    <PetPart unit={unit} x={84} y={19} width={14} height={18} style={style}>
      <Rect {...line} x={-2.4} y={-6} width={4.8} height={8} rx={2.4} />
      <Path
        {...line}
        strokeLinecap="round"
        d="M -4.4 -0.5 Q -4.4 5 0 5 Q 4.4 5 4.4 -0.5 M 0 5 V 7.8"
      />
      <Path
        stroke={PET_COLORS.pink}
        strokeWidth={1.9}
        strokeLinecap="round"
        d="M -5.5 -6.5 L 5.5 7.5"
      />
    </PetPart>
  );
}
