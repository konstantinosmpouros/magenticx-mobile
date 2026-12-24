/**
 * The app's one kind of panel: up from the bottom, where the thumb is.
 *
 * It goes away with a pull on its top, the cross, a tap outside or Android's
 * back. It is a native modal, because the dock is drawn above the navigation and
 * a sheet of the navigation would come up behind it.
 */
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from "react-native-gesture-handler";
import {
  KeyboardAwareScrollView,
  useReanimatedKeyboardAnimation,
} from "react-native-keyboard-controller";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { colors as palette, radius, spacing, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";
import { useScreenSize } from "../useScreenSize";

const MOVE = { duration: 420, easing: Easing.bezier(0.22, 1, 0.36, 1) };
/** Pulled this far, or this fast, it closes. */
const CLOSE_DISTANCE = 90;
const CLOSE_SPEED = 600;
/** What stays visible of the screen behind the tallest sheet. */
const TOP_GAP = 14;

type SheetProps = {
  open: boolean;
  title: string;
  /** What it is a part of, in small letters over the title. */
  under?: string;
  /** Which of its pages this is: each begins at its top. One gone back to is where it was left. */
  page?: string;
  /** As tall as the screen allows, instead of as tall as what is in it. */
  tall?: boolean;
  /** The screen behind stays as bright as it is: the person chooses by looking at it. */
  clear?: boolean;
  /** Told how tall it is, for a screen that moves out of its way. */
  onHeight?: (height: number) => void;
  onClose: () => void;
  /** It was opened from another one, which is still under it. */
  onBack?: () => void;
  /** The one thing to do with all of it. */
  action?: { icon: IconName; label: string; onPress: () => void };
  children: ReactNode;
};

export function Sheet({
  open,
  title,
  under,
  page = "",
  tall = false,
  clear = false,
  onHeight,
  onClose,
  onBack,
  action,
  children,
}: SheetProps) {
  const { t } = useTranslation();
  const { mode, colors } = useTheme();
  const { height } = useScreenSize();
  const insets = useSafeAreaInsets();
  /** Stays until it has slid away. */
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  /** 0 in place, 1 below the screen. */
  const away = useSharedValue(1);
  /** While it leaves, a pull must not stop it: it would stay half open with nothing to close it. */
  const leaving = useSharedValue(!open);

  useEffect(() => {
    if (!shown) return;
    leaving.set(!open);
    away.set(
      withTiming(open ? 0 : 1, MOVE, (done) => {
        if (done && !open) scheduleOnRN(setShown, false);
      }),
    );
  }, [open, shown, away, leaving]);

  const pull = usePanGesture({
    onUpdate: ({ translationY }) => {
      if (leaving.get()) return;
      away.set(Math.max(0, translationY) / height);
    },
    onDeactivate: ({ translationY, velocityY }) => {
      if (leaving.get()) return;
      if (translationY > CLOSE_DISTANCE || velocityY > CLOSE_SPEED) scheduleOnRN(onClose);
      else away.set(withTiming(0, MOVE));
    },
  });
  /**
   * A field in it brings the keyboard up. A low panel stands on it. A tall one has no room to
   * go up: it stays, and brings the field into sight by itself.
   */
  const keyboard = useReanimatedKeyboardAnimation();
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: away.get() * height + (tall ? 0 : keyboard.height.get()) }],
  }));
  const dim = useAnimatedStyle(() => ({ opacity: 1 - away.get() }));

  /** How far down each page was. */
  const places = useRef(new Map<string, number>());
  const pages = useRef<ComponentRef<typeof ScrollView>>(null);
  const placed = useRef<string | null>(null);
  useEffect(() => {
    if (open) return;
    places.current.clear();
    placed.current = null;
  }, [open]);

  const goBack = () => {
    places.current.delete(page);
    onBack?.();
  };

  const most = height - insets.top - TOP_GAP;
  const Pages = (tall ? KeyboardAwareScrollView : ScrollView) as typeof ScrollView;
  return (
    <Modal
      visible={shown}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onBack ? goBack : onClose}
    >
      <GestureHandlerRootView pointerEvents={open ? "auto" : "none"} style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, dim]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
            onPress={onClose}
            style={[styles.scrim, { opacity: clear ? 0 : mode === "dark" ? 0.65 : 0.4 }]}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          onLayout={({ nativeEvent }) => onHeight?.(nativeEvent.layout.height)}
          style={[
            styles.sheet,
            { backgroundColor: colors.background, borderColor: colors.line, maxHeight: most },
            // On black the dimmed screen is black too, so the edge needs a line.
            mode === "dark" && styles.edge,
            tall && { height: most },
            slide,
          ]}
        >
          <GestureDetector gesture={pull}>
            <View style={styles.head}>
              <View style={[styles.grip, { backgroundColor: colors.line }]} />
              {onBack ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("common.back")}
                  onPress={goBack}
                  style={[styles.close, styles.back]}
                >
                  <Icon name="back" color={colors.ink} />
                </Pressable>
              ) : null}
              <View style={styles.title}>
                {under ? (
                  <Txt variant="small" color="muted" numberOfLines={1} ellipsizeMode="head">
                    {under}
                  </Txt>
                ) : null}
                <Txt variant="heading" accessibilityRole="header" numberOfLines={2}>
                  {title}
                </Txt>
              </View>
              {action ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={action.label}
                  onPress={action.onPress}
                  style={styles.close}
                >
                  <Icon name={action.icon} color={colors.ink} />
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("common.close")}
                onPress={onClose}
                style={styles.close}
              >
                <Icon name="close" color={colors.ink} />
              </Pressable>
            </View>
          </GestureDetector>
          <Pages
            key={page}
            ref={pages}
            keyboardShouldPersistTaps="handled"
            onScroll={({ nativeEvent }) => places.current.set(page, nativeEvent.contentOffset.y)}
            scrollEventThrottle={64}
            onContentSizeChange={() => {
              if (placed.current === page) return;
              placed.current = page;
              pages.current?.scrollTo({ y: places.current.get(page) ?? 0, animated: false });
            }}
            style={tall ? styles.root : styles.fitted}
            contentContainerStyle={[styles.within, { paddingBottom: insets.bottom + 18 }]}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </Pages>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fitted: { flexGrow: 0, flexShrink: 1 },
  scrim: { flex: 1, backgroundColor: palette.light.ink },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  edge: { borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 18,
    paddingBottom: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
  },
  grip: {
    position: "absolute",
    top: 8,
    left: "50%",
    width: 36,
    height: 4,
    marginLeft: -6,
    borderRadius: 2,
  },
  title: { flex: 1 },
  close: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  back: { marginLeft: -14 },
  within: { paddingHorizontal: 14 },
});
