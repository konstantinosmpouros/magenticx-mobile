/**
 * The top of home, voice and avatar: past conversations, the switch between the
 * three, and what waits for the person.
 *
 * Each of the three is its own route and draws its own bar on the same spot. The
 * black mark starts from where the last one left it, so they read as one screen.
 */
import { useIsFocused, useRouter } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { fonts, typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { usePanels } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

const MODES = ["text", "voice", "avatar"] as const;
export type Mode = (typeof MODES)[number];

const MOVE = { duration: 400, easing: Easing.bezier(0.22, 1, 0.36, 1) };
const SIDE = 48;
const HEIGHT = 36;
const PAD = 4;

/** Where the mark was last drawn, by whichever screen was in front. */
let lastDrawn = 0;

export function ModeBar({ mode }: { mode: Mode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const waiting = useWorkspace((work) => work.waiting.length);
  const unread = useWorkspace((work) => work.recent.some((item) => item.unread));
  const { openMenu, openSheet } = usePanels.getState();

  const index = MODES.indexOf(mode);
  const at = useSharedValue(lastDrawn);
  useEffect(() => {
    if (!focused) return;
    at.set(lastDrawn);
    at.set(withTiming(index, MOVE));
    lastDrawn = index;
  }, [focused, index, at]);

  const segment = Math.min(84, (width - 2 * (SIDE + 12 + PAD)) / MODES.length);
  const mark = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() * segment }] }));

  // Home is always at the bottom of the stack; the other two lie on it, never on each other.
  const go = (next: Mode) => {
    // A second tap while the first one is still being answered would open a screen twice.
    if (next === mode || !focused) return;
    if (next === "text") router.dismissTo("/");
    else if (mode === "text") router.push(`/${next}`);
    else router.replace(`/${next}`);
  };

  return (
    <View style={styles.bar}>
      <SideButton
        icon="menu"
        label={unread ? `${t("chats.title")}, ${t("chats.unread")}` : t("chats.title")}
        onPress={openMenu}
      >
        {unread ? (
          <View
            style={[styles.dot, { backgroundColor: colors.ink, borderColor: colors.background }]}
          />
        ) : null}
      </SideButton>
      <View
        accessibilityRole="tablist"
        style={[styles.switch, { backgroundColor: colors.soft, width: segment * 3 + PAD * 2 }]}
      >
        <Animated.View
          style={[styles.mark, { width: segment, backgroundColor: colors.ink }, mark]}
        />
        {MODES.map((name, place) => (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: name === mode }}
            accessibilityLabel={t(`modes.${name}`)}
            hitSlop={{ top: 8, bottom: 8 }}
            onPress={() => go(name)}
            style={[styles.segment, { width: segment }]}
          >
            <ModeLabel at={at} place={place} text={t(`modes.${name}`)} />
          </Pressable>
        ))}
      </View>
      <SideButton
        icon="bell"
        label={t("notifications.count", { number: waiting })}
        onPress={() => openSheet("notifications")}
      >
        {waiting > 0 ? (
          <View
            style={[styles.count, { backgroundColor: colors.ink, borderColor: colors.background }]}
          >
            <Txt variant="small" color="onInk" maxFontSizeMultiplier={1} style={styles.number}>
              {waiting > 9 ? "9+" : waiting}
            </Txt>
          </View>
        ) : null}
      </SideButton>
    </View>
  );
}

/** Its colour follows the mark: white only while the black is really behind it. */
function ModeLabel({ at, place, text }: { at: SharedValue<number>; place: number; text: string }) {
  const { colors } = useTheme();
  const { ink, onInk } = colors;
  const color = useAnimatedStyle(() => ({
    color: interpolateColor(Math.min(1, Math.abs(at.get() - place)), [0, 1], [onInk, ink]),
  }));
  return (
    <Animated.Text maxFontSizeMultiplier={1.1} numberOfLines={1} style={[styles.label, color]}>
      {text}
    </Animated.Text>
  );
}

type SideButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  children: React.ReactNode;
};

function SideButton({ icon, label, onPress, children }: SideButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.side}
    >
      <Icon name={icon} color={colors.ink} />
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  side: { width: SIDE, height: SIDE, alignItems: "center", justifyContent: "center" },
  dot: {
    position: "absolute",
    top: 9,
    right: 7,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
  },
  count: {
    position: "absolute",
    top: 1,
    right: 0,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  number: { fontFamily: fonts.medium },
  switch: { flexDirection: "row", padding: PAD, borderRadius: HEIGHT / 2 + PAD },
  mark: { position: "absolute", left: PAD, top: PAD, height: HEIGHT, borderRadius: HEIGHT / 2 },
  segment: { height: HEIGHT, alignItems: "center", justifyContent: "center" },
  label: { ...typography.small, fontFamily: fonts.medium },
});
