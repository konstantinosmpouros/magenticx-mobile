/**
 * A panel at the left edge that the whole app slides aside for, dock and pet
 * included. It wraps the navigation in `_layout.tsx`.
 */
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

import { usePanels } from "./usePanels";

const MOVE = { duration: 420, easing: Easing.bezier(0.22, 1, 0.36, 1) };

/** Nearly the whole screen, with a strip of the app left to tap. */
export function panelWidth(screen: number): number {
  return Math.min(330, screen * 0.84);
}

export function SidePanel({ panel, children }: { panel: ReactNode; children: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const width = panelWidth(useWindowDimensions().width);
  const open = usePanels((panels) => panels.menu);
  const close = usePanels((panels) => panels.closeAll);
  const keyboard = useReanimatedKeyboardAnimation();
  const at = useSharedValue(0);

  useEffect(() => {
    at.set(withTiming(open ? 1 : 0, MOVE));
    if (!open) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => back.remove();
  }, [open, at, close]);

  const aside = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() * width }] }));
  const shade = useAnimatedStyle(() => ({ opacity: at.get() * 0.55 }));
  // The search field brings the keyboard up: the list ends above it. Closed, the panel
  // stays as it is: another field's keyboard would lay the whole list out on every frame.
  const above = useAnimatedStyle(() => ({
    paddingBottom: at.get() === 0 ? 0 : -keyboard.height.get(),
  }));

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <Animated.View
        pointerEvents={open ? "auto" : "none"}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? "auto" : "no-hide-descendants"}
        style={[styles.panel, { width }, above]}
      >
        {panel}
      </Animated.View>
      <Animated.View
        accessibilityElementsHidden={open}
        importantForAccessibility={open ? "no-hide-descendants" : "auto"}
        style={[
          styles.fill,
          { backgroundColor: colors.background, borderColor: colors.line },
          open && styles.aside,
          aside,
        ]}
      >
        {children}
      </Animated.View>
      <Animated.View pointerEvents={open ? "auto" : "none"} style={[styles.shade, aside]}>
        <Animated.View style={[styles.fill, { backgroundColor: colors.background }, shade]}>
          {open ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("chats.close")}
              onPress={close}
              style={styles.fill}
            />
          ) : null}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  panel: { position: "absolute", left: 0, top: 0, bottom: 0 },
  aside: { borderRadius: radius.sheet, overflow: "hidden", borderLeftWidth: 1 },
  shade: { ...StyleSheet.absoluteFill },
});
