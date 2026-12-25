/** Under the dock, in reach of the thumb: text, voice or avatar. Drawn once, like the dock, so its mark slides. */
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/shared/theme/useTheme";
import { glideIn, useArrival } from "@/shared/ui/arrival";
import { Icon, type IconName } from "@/shared/ui/Icon";

import { MODES, type Mode } from "./dockStore";
import { MODES_HEIGHT, underFloor } from "./geometry";

const ICONS: Record<Mode, IconName> = { text: "chat", voice: "voice", avatar: "paw" };
const MOVE = { duration: 400, easing: Easing.bezier(0.22, 1, 0.36, 1) };
const WIDTH = 60;
const GAP = 6;
/** A second tap while the first one is still being answered would open a screen twice. */
const ANSWERED_MS = 500;
let lastTap = 0;

function tooSoon(): boolean {
  const now = Date.now();
  if (now - lastTap < ANSWERED_MS) return true;
  lastTap = now;
  return false;
}

type DockModesProps = {
  mode: Mode;
  /** What the keyboard takes of the screen: it comes over them, so they are gone before it does. */
  taken: SharedValue<number>;
};

export function DockModes({ mode, taken }: DockModesProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [arrives] = useState(() => useArrival.getState().stage === "flow");
  const index = MODES.indexOf(mode);
  const at = useSharedValue(index);
  useEffect(() => at.set(withTiming(index, MOVE)), [index, at]);
  const mark = useAnimatedStyle(() => ({
    transform: [{ translateX: at.get() * (WIDTH + GAP) }],
  }));

  const seen = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, taken.get() / MODES_HEIGHT) }));

  // Home is always at the bottom of the stack; the other two lie on it, never on each other.
  const go = (next: Mode) => {
    if (next === mode || tooSoon()) return;
    if (next === "text") router.dismissTo("/");
    else if (mode === "text") router.push(`/${next}`);
    else router.replace(`/${next}`);
  };

  return (
    <Animated.View
      entering={
        arrives ? glideIn({ y: 2 * MODES_HEIGHT + insets.bottom }, 120) : FadeIn.duration(200)
      }
      exiting={FadeOut.duration(120)}
      pointerEvents="box-none"
      style={[styles.place, { bottom: underFloor(insets.bottom) }]}
    >
      <Animated.View accessibilityRole="tablist" style={[styles.row, seen]}>
        <Animated.View style={[styles.mode, styles.mark, { backgroundColor: colors.soft }, mark]} />
        {MODES.map((name) => (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: name === mode }}
            accessibilityLabel={t(`modes.${name}`)}
            hitSlop={{ top: 4, bottom: 8, left: GAP / 2, right: GAP / 2 }}
            onPress={() => go(name)}
            style={({ pressed }) => [styles.mode, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Icon name={ICONS[name]} color={name === mode ? colors.ink : colors.muted} />
          </Pressable>
        ))}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  row: { flexDirection: "row", gap: GAP },
  mode: {
    width: WIDTH,
    height: MODES_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: MODES_HEIGHT / 2,
  },
  mark: { position: "absolute", left: 0, top: 0 },
});
