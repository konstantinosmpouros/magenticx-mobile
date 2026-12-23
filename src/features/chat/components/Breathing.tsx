/** Something that is being worked on right now breathes: the only sign that time is passing. */
import { useEffect } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

export function Breathing({ style }: { style: StyleProp<ViewStyle> }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.set(
      withRepeat(withTiming(0.25, { duration: 800 }), -1, true, undefined, ReduceMotion.System),
    );
  }, [opacity]);
  const breath = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[style, breath]} />;
}
