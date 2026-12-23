/** One short line at the top that says what just happened, and goes by itself. */
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";

import { useTheme } from "@/shared/theme/useTheme";

import { Icon } from "./Icon";
import { Txt } from "./Txt";

const SHOWN_MS = 2400;
/** Under the bar at the top of a screen. */
const UNDER_BAR = 58;

type Said = { text: string; done: boolean; count: number };

const useToast = create<{ said: Said | null }>()(() => ({ said: null }));
let count = 0;

/** `done`: it happened. Otherwise it says why it did not. */
export function toast(text: string, done = false): void {
  useToast.setState({ said: { text, done, count: (count += 1) } });
}

export function ToastHost() {
  const { colors } = useTheme();
  const { top } = useSafeAreaInsets();
  const said = useToast((state) => state.said);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => useToast.setState({ said: null }), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [said]);
  return (
    <View pointerEvents="none" style={[styles.place, { top: top + UNDER_BAR }]}>
      {said ? (
        <Animated.View
          key={said.count}
          entering={FadeInUp.duration(220)}
          exiting={FadeOutUp.duration(160)}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          style={[styles.pill, { backgroundColor: colors.ink, borderColor: colors.background }]}
        >
          {said.done ? <Icon name="check" size={18} color={colors.onInk} /> : null}
          <Txt variant="small" color="onInk" style={styles.text}>
            {said.text}
          </Txt>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: "absolute", left: 24, right: 24, alignItems: "center" },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 17,
    borderRadius: 24,
    // Seen as its own thing over a bubble of the same colour.
    borderWidth: 3,
  },
  text: { flexShrink: 1 },
});
