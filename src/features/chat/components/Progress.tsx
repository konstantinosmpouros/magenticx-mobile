/** How far something has come. */
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { useTheme } from "@/shared/theme/useTheme";

export function Progress({ at }: { at: number }) {
  const { colors } = useTheme();
  const reached = useSharedValue(at);
  useEffect(() => {
    reached.set(withTiming(at, { duration: 500 }));
  }, [at, reached]);
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: reached.get() }] }));
  return (
    <View style={[styles.line, { backgroundColor: colors.line }]}>
      <Animated.View style={[styles.line, styles.bar, { backgroundColor: colors.ink }, bar]} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { height: 3, borderRadius: 2, overflow: "hidden" },
  bar: { transformOrigin: "left" },
});
