/** One of the dock's two actions: a tap, or a press and hold for what cannot be taken back. */
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

import type { DockAction } from "./dockStore";
import { DOCK_HEIGHT } from "./geometry";

/**
 * The fill is the timer of the hold, not decoration, so it runs with reduced
 * motion too: skipped, it would end at once and a touch would approve.
 */
const HOLD = { duration: 800, easing: Easing.linear, reduceMotion: ReduceMotion.Never };

type Rect = { left: number; width: number; top: number };

export function DockActionButton({ action, rect }: { action: DockAction; rect: Rect }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const held = useSharedValue(0);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: held.get() }] }));

  const finish = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    action.onPress();
  };
  const press = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    held.set(
      withTiming(1, HOLD, (done) => {
        if (done) scheduleOnRN(finish);
      }),
    );
  };
  const release = () => {
    cancelAnimation(held);
    held.set(withTiming(0, { duration: 120 }));
  };

  return (
    <Animated.View
      entering={FadeIn.delay(220).duration(200)}
      exiting={FadeOut.duration(80)}
      style={[styles.place, rect]}
    >
      {action.hold ? (
        <View style={styles.clip}>
          <Animated.View style={[styles.fill, { backgroundColor: colors.muted }, fill]} />
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={action.spoken ?? action.label}
        accessibilityState={
          action.selected === undefined ? undefined : { selected: action.selected }
        }
        accessibilityHint={action.hold ? t("dock.hold") : undefined}
        // A screen reader's double tap is already deliberate, so it does not have to hold.
        // Android calls it an action, iPhone a tap.
        accessibilityActions={action.hold ? [{ name: "activate" }] : undefined}
        onAccessibilityAction={action.hold ? finish : undefined}
        onAccessibilityTap={action.hold ? finish : undefined}
        onPress={action.hold ? undefined : action.onPress}
        onPressIn={action.hold ? press : undefined}
        onPressOut={action.hold ? release : undefined}
        style={({ pressed }) => [
          styles.button,
          { opacity: pressed && action.hold !== true ? 0.6 : 1 },
        ]}
      >
        {typeof action.icon === "string" ? (
          <Icon name={action.icon} color={colors.onInk} />
        ) : (
          action.icon
        )}
        <Txt
          variant="label"
          color="onInk"
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={styles.label}
        >
          {action.label}
        </Txt>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: "absolute", height: DOCK_HEIGHT },
  button: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  // A single line is cut at its box, and the accent of a Greek capital hangs outside it.
  label: { paddingHorizontal: 4, marginHorizontal: -4 },
  clip: {
    ...StyleSheet.absoluteFill,
    left: 2,
    overflow: "hidden",
    borderTopRightRadius: radius.inner,
    borderBottomRightRadius: radius.inner,
  },
  fill: { flex: 1, transformOrigin: "left" },
});
