/** How a part comes in from where it cannot be seen, and leaves again. Reduced motion skips the way. */
import { Easing, withDelay, withTiming } from "react-native-reanimated";

export type Way = { x?: number; y?: number };

/** One pace for everything: what comes in then pushes what leaves, and never runs into it. */
const PACE = { duration: 720, easing: Easing.bezier(0.45, 0, 0.12, 1) };
/** By now a part that leaves over the whole width is off the screen. */
export const GONE_MS = 400;

export const glideIn =
  ({ x = 0, y = 0 }: Way, delay = 0) =>
  () => {
    "worklet";
    return {
      initialValues: { transform: [{ translateX: x }, { translateY: y }] },
      animations: {
        transform: [
          { translateX: withDelay(delay, withTiming(0, PACE)) },
          { translateY: withDelay(delay, withTiming(0, PACE)) },
        ],
      },
    };
  };

export const glideOut =
  ({ x = 0, y = 0 }: Way, delay = 0) =>
  () => {
    "worklet";
    return {
      initialValues: { transform: [{ translateX: 0 }, { translateY: 0 }] },
      animations: {
        transform: [
          { translateX: withDelay(delay, withTiming(x, PACE)) },
          { translateY: withDelay(delay, withTiming(y, PACE)) },
        ],
      },
    };
  };
