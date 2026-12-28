/** What comes down from under a line when it is asked for, and goes back. */
import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const MOVE = { duration: 280, easing: Easing.bezier(0.22, 1, 0.36, 1) };

export function Drop({ open, children }: { open: boolean; children: ReactNode }) {
  const tall = useSharedValue(0);
  const out = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    out.set(withTiming(open ? 1 : 0, MOVE));
  }, [open, out]);
  const style = useAnimatedStyle(() => ({ height: out.get() * tall.get(), opacity: out.get() }));
  return (
    <Animated.View
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? "auto" : "no-hide-descendants"}
      style={[styles.window, style]}
    >
      <View
        onLayout={({ nativeEvent }) => tall.set(nativeEvent.layout.height)}
        style={styles.inside}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: "hidden" },
  inside: { position: "absolute", left: 0, right: 0, top: 0 },
});
