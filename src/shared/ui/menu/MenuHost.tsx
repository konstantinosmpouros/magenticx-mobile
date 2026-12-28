/**
 * Draws the menu that `openMenu` asks for, above everything, the dock too.
 *
 * Written here because a ready one is either the system's own, which cannot take the
 * app's look, or needs a native package that Expo Go does not have.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

import { EDGE, placeMenu } from "./place";
import { closeMenu, useMenu } from "./useMenu";
import { corner } from "./whereIs";

const OPEN = { duration: 220, easing: Easing.bezier(0.22, 1, 0.36, 1) };
const CLOSE = { duration: 110 };
/** The next panel cannot come up while this one is still in front. */
const GONE_MS = 140;
const WIDTH = 244;
/** One with a longer line gets the room for it, so that no line is cut. */
const WIDE = 292;
const LONG_LABEL = 16;
/** As far as its words grow with the phone's text size. */
const MOST_GROWN = 1.3;
const ROW = 50;
const PAD = 8;
const APART = 9;

export function MenuHost() {
  const { t } = useTranslation();
  const { mode, colors } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const menu = useMenu((state) => state.menu);
  /** What is drawn: it stays while it fades. */
  const [shown, setShown] = useState(menu);
  if (menu && menu !== shown) setShown(menu);
  const there = useSharedValue(0);

  useEffect(() => {
    there.set(withTiming(menu ? 1 : 0, menu ? OPEN : CLOSE));
    if (menu) return;
    const timer = setTimeout(() => setShown(null), GONE_MS - 20);
    return () => clearTimeout(timer);
  }, [menu, there]);
  const grow = useAnimatedStyle(() => ({
    opacity: Math.min(1, there.get() * 1.6),
    transform: [{ scale: 0.86 + 0.14 * there.get() }],
  }));

  if (!shown) return <View ref={corner} collapsable={false} style={styles.corner} />;
  const { items, spot } = shown;
  const tall = items.length * ROW + 2 * PAD + items.filter(({ apart }) => apart).length * APART;
  const roomy = items.some(({ label }) => label.length > LONG_LABEL) ? WIDE : WIDTH;
  const wide = Math.min(roomy * Math.min(Math.max(fontScale, 1), MOST_GROWN), width - 2 * EDGE);
  const place = placeMenu(
    spot,
    { width: wide, height: tall },
    { ...{ width, height, top, bottom } },
  );
  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={closeMenu}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("common.close")}
        onPress={closeMenu}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        accessibilityViewIsModal
        accessibilityRole="menu"
        style={[
          styles.menu,
          mode === "light" && styles.lifted,
          {
            width: wide,
            ...{ left: place.left, top: place.top, transformOrigin: place.origin },
            backgroundColor: mode === "dark" ? colors.soft : colors.background,
            borderColor: colors.line,
          },
          grow,
        ]}
      >
        {items.map(({ icon, label, chosen, apart, onPress }) => (
          <View key={label}>
            {apart ? <View style={[styles.rule, { backgroundColor: colors.line }]} /> : null}
            <Pressable
              accessibilityRole="menuitem"
              accessibilityState={{ selected: chosen }}
              onPress={() => {
                closeMenu();
                setTimeout(onPress, GONE_MS);
              }}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Icon name={icon} color={colors.ink} solid={chosen} />
              <Txt numberOfLines={1} maxFontSizeMultiplier={MOST_GROWN} style={styles.label}>
                {label}
              </Txt>
            </Pressable>
          </View>
        ))}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  corner: { position: "absolute", left: 0, top: 0, width: 1, height: 1 },
  menu: {
    position: "absolute",
    paddingVertical: PAD,
    borderRadius: radius.inner,
    borderWidth: StyleSheet.hairlineWidth,
  },
  lifted: { boxShadow: "0 10 34 0 rgba(0,0,0,0.16)" },
  row: { height: ROW, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 18 },
  label: { flex: 1 },
  rule: { height: 1, marginVertical: (APART - 1) / 2, marginHorizontal: 18 },
});
