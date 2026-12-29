/**
 * The words fade out before they reach the top of the conversation, as they do over the dock.
 * Only once some have gone up there: at its beginning the first message stands clear.
 */
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useTheme } from "@/shared/theme/useTheme";

const HEIGHT = 32;

/** `gone`: how far the list has been scrolled, in points. */
export function TopFade({ gone }: { gone: SharedValue<number> }) {
  const { colors } = useTheme();
  const shown = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, gone.get() / HEIGHT)),
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.fade, shown]}>
      <Svg width="100%" height={HEIGHT}>
        <Defs>
          <LinearGradient id="top" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.background} stopOpacity={1} />
            <Stop offset="1" stopColor={colors.background} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={HEIGHT} fill="url(#top)" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fade: { position: "absolute", top: 0, left: 0, right: 0, height: HEIGHT },
});
