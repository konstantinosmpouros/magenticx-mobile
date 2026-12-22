/**
 * One of the two round controls of a call, in voice and with an avatar alike.
 *
 * The one that is lit is on. Under it stands how things are ("Mic on", "Muted"), so
 * nobody has to guess whether a word on a button is its state or what it would do.
 */
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

import type { DockAction } from "./dockStore";
import { DISC_GAP, DOCK_HEIGHT } from "./geometry";

type Rect = { left: number; width: number; top: number };

export function DockCallButton({ action, rect }: { action: DockAction; rect: Rect }) {
  const { colors } = useTheme();
  const { quiet = false, level, caption, icon } = action;
  const off = useSharedValue(quiet ? 1 : 0);
  useEffect(() => {
    off.set(withTiming(quiet ? 1 : 0, { duration: 180 }));
  }, [quiet, off]);
  const cover = useAnimatedStyle(() => ({ opacity: off.get() }));
  const heard = useDerivedValue(() => level?.get() ?? 0);
  const ring = useAnimatedStyle(() => ({
    opacity: (1 - off.get()) * Math.min(0.35, heard.get() * 2),
    transform: [{ scale: 1 + heard.get() * 0.32 }],
  }));

  return (
    <Animated.View
      entering={FadeIn.delay(220).duration(200)}
      exiting={FadeOut.duration(80)}
      style={[styles.place, rect]}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.disc, styles.ring, { borderColor: colors.ink }, ring]}
      />
      {/* The dock draws the disc itself in ink, so that it can grow out of the magnet. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.disc, styles.cover, { backgroundColor: colors.soft }, cover]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={action.spoken ?? action.label}
        accessibilityValue={caption ? { text: caption } : undefined}
        hitSlop={8}
        onPress={action.onPress}
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.6 : 1 }]}
      >
        {typeof icon === "string" ? (
          <Icon name={icon} size={25} color={quiet ? colors.ink : colors.onInk} />
        ) : (
          icon
        )}
      </Pressable>
      {caption ? (
        <View pointerEvents="none" style={styles.caption}>
          <Txt variant="small" numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {caption}
          </Txt>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: "absolute", height: DOCK_HEIGHT },
  disc: { ...StyleSheet.absoluteFill, borderRadius: DOCK_HEIGHT / 2 },
  ring: { borderWidth: 3 },
  // A hair larger than the disc under it, whose edge would show through.
  cover: { top: -1, left: -1, right: -1, bottom: -1, borderRadius: DOCK_HEIGHT / 2 + 1 },
  button: { flex: 1, alignItems: "center", justifyContent: "center" },
  caption: {
    position: "absolute",
    top: DOCK_HEIGHT + 6,
    left: -DISC_GAP,
    right: -DISC_GAP,
    alignItems: "center",
  },
});
