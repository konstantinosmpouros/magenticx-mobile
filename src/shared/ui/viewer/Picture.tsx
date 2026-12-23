/** One picture of the viewer: two fingers or a double tap bring it closer, a pull down puts it away. */
import { useState } from "react";
import { Image, StyleSheet } from "react-native";
import {
  GestureDetector,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import type { PickedFile } from "@/shared/attachments";

import { fitted, settled, WHOLE, zoomAt, type Size, type Zoom } from "./zoom";

const MOVE = { duration: 260, easing: Easing.bezier(0.22, 1, 0.36, 1) };
const CLOSER = 2.5;
const CLOSE_DISTANCE = 110;
const CLOSE_SPEED = 700;

type PictureProps = {
  file: PickedFile;
  screen: Size;
  /** How far it is pulled down, for what is around it to fade. */
  pulled: SharedValue<number>;
  /** Brought closer: a finger moves the picture now, not the row of them. */
  onCloser: (closer: boolean) => void;
  onTap: () => void;
  onClose: () => void;
};

export function Picture({ file, screen, pulled, onCloser, onTap, onClose }: PictureProps) {
  const [closer, setCloser] = useState(false);
  const [size, setSize] = useState<Size>(screen);
  const at = useSharedValue<Zoom>(WHOLE);
  const from = useSharedValue<Zoom>(WHOLE);
  const box = fitted(size, screen);

  const tell = (now: boolean) => {
    setCloser(now);
    onCloser(now);
  };
  const go = (next: Zoom) => {
    "worklet";
    at.set(withTiming(next, MOVE));
    scheduleOnRN(tell, next.scale > 1.01);
  };
  const place = (x: number, y: number) => {
    "worklet";
    return [x - screen.width / 2, y - screen.height / 2] as const;
  };

  const pinch = usePinchGesture({
    onActivate: () => {
      from.set(at.get());
    },
    onUpdate: ({ scale, focalX, focalY }) => {
      const next = Math.max(0.7, from.get().scale * scale);
      at.set(zoomAt(from.get(), next, ...place(focalX, focalY)));
    },
    onDeactivate: () => go(settled(at.get(), box, screen)),
  });
  const drag = usePanGesture({
    maxPointers: 1,
    // At its whole size a finger sideways turns to the next picture.
    activeOffsetY: closer ? undefined : [-14, 14],
    failOffsetX: closer ? undefined : [-14, 14],
    onActivate: () => {
      from.set(at.get());
    },
    onUpdate: ({ translationX, translationY }) => {
      const { scale, x, y } = from.get();
      if (closer) at.set({ scale, x: x + translationX, y: y + translationY });
      else {
        at.set({ scale: 1, x: translationX, y: translationY });
        pulled.set(Math.min(1, Math.abs(translationY) / 320));
      }
    },
    onDeactivate: ({ translationY, velocityY }) => {
      if (closer) return go(settled(at.get(), box, screen));
      if (translationY > CLOSE_DISTANCE || velocityY > CLOSE_SPEED) return scheduleOnRN(onClose);
      pulled.set(withTiming(0, MOVE));
      at.set(withTiming(WHOLE, MOVE));
    },
  });
  const twice = useTapGesture({
    numberOfTaps: 2,
    onActivate: ({ x, y }) =>
      go(closer ? WHOLE : settled(zoomAt(WHOLE, CLOSER, ...place(x, y)), box, screen)),
  });
  const once = useTapGesture({
    requireToFail: twice,
    onActivate: () => scheduleOnRN(onTap),
  });
  const gesture = useSimultaneousGestures(pinch, drag, twice, once);

  const moved = useAnimatedStyle(() => {
    const { scale, x, y } = at.get();
    return { transform: [{ translateX: x }, { translateY: y }, { scale }] };
  });
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.page, screen]}>
        <Animated.View style={[box, moved]}>
          <Image
            source={{ uri: file.uri }}
            accessibilityLabel={file.name}
            resizeMode="contain"
            // The largest a phone can show: more would only cost memory.
            resizeMethod="resize"
            onLoad={({ nativeEvent }) => setSize(nativeEvent.source)}
            style={styles.picture}
          />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  page: { alignItems: "center", justifyContent: "center" },
  picture: { width: "100%", height: "100%" },
});
