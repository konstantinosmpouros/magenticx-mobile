/**
 * Signing in: the pet passes its time playing on the two ways in.
 *
 * They are the two sides of the open magnet. Once you are in, they come back as home's
 * one text field. The words travel one way, from the right edge to the left, and never
 * change on the spot: it is one movement from the logo to home (`shared/ui/arrival`).
 */
import { Fragment, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { CompanionState } from "@/core";
import { readEnv } from "@/shared/config/env";
import { LEGAL, openLegal } from "@/shared/pages";
import { spacing, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { glideIn, glideOut, useArrival } from "@/shared/ui/arrival";
import { BrandMark } from "@/shared/ui/BrandMark";
import { MODES_HEIGHT, PRINT_HEIGHT, underFloor, useDock, type DockAction } from "@/shared/ui/dock";
import { Txt } from "@/shared/ui/Txt";
import { useScreenSize } from "@/shared/ui/useScreenSize";

import { useSignIn, type SignInPhase } from "../hooks/useSignIn";
import { PROVIDER_NAMES, ProviderMark, type Provider } from "@/shared/ui/ProviderMark";

const MOOD: Record<SignInPhase, CompanionState> = {
  ready: "idle",
  waiting: "thinking",
  signedIn: "happy",
  visiting: "happy",
  denied: "sad",
  closing: "sad",
  offline: "sad",
  failed: "sad",
};

const { demo: DEMO } = readEnv();
/** What stands under the two ways in: the small print, and over it a look around without an account. */
const UNDER = PRINT_HEIGHT + (DEMO ? TOUCH + spacing.sm : 0);

export function SignInScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { phase, leaving, start, look } = useSignIn();
  const { width } = useScreenSize();
  const busy = phase === "waiting" || phase === "signedIn" || phase === "visiting";
  const begins = useArrival((arrival) => arrival.stage !== "logo");
  const reach = useArrival((arrival) => arrival.reach);
  // After a sign-out too, the next way into home is this same one.
  useEffect(() => {
    if (useArrival.getState().stage === "here") reach("flow");
  }, [reach]);
  const below = UNDER + PRINT_HEIGHT + insets.bottom;
  /** One line after the other, over the whole screen. */
  const line = (order: number) => ({
    entering: glideIn({ x: width }, 45 * order),
    exiting: glideOut({ x: -width }, 45 * order),
  });

  const action = (provider: Provider): DockAction => ({
    label: PROVIDER_NAMES[provider],
    spoken: t("signIn.with", { name: PROVIDER_NAMES[provider] }),
    icon: <ProviderMark provider={provider} />,
    onPress: () => {
      if (!busy) void start(provider);
    },
  });
  useDock({
    // After a refusal it is sorry, not playful.
    // Leaving, it is home's already: the field, and the place of the three icons under it.
    shape: leaving ? "field" : busy ? "away" : phase === "ready" ? "play" : "open",
    actions: leaving ? undefined : { left: action("microsoft"), right: action("oracle") },
    under: leaving ? MODES_HEIGHT : UNDER,
    pet: { state: MOOD[phase], label: t("signIn.pet") },
  });

  return (
    <View
      style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 14 }]}
    >
      {begins && !leaving ? (
        <>
          <Animated.View {...line(0)} style={styles.brand}>
            <BrandMark size={36} />
            <Txt variant="label">{t("app.name")}</Txt>
          </Animated.View>
          <View accessibilityLiveRegion="polite" style={styles.words}>
            <Animated.View key={`${phase} title`} {...line(1)}>
              <Txt variant="title" accessibilityRole="header">
                {t(`signIn.${phase}.title`)}
              </Txt>
            </Animated.View>
            <Animated.View key={`${phase} body`} {...line(2)}>
              <Txt variant="small" color="muted">
                {t(`signIn.${phase}.body`)}
              </Txt>
            </Animated.View>
          </View>
        </>
      ) : null}
      {DEMO && begins && !busy ? (
        <Animated.View
          entering={glideIn({ y: below }, 200)}
          exiting={glideOut({ y: below })}
          style={[styles.look, { bottom: underFloor(insets.bottom) + PRINT_HEIGHT + spacing.sm }]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={look}
            style={({ pressed }) => [
              styles.pill,
              { backgroundColor: colors.soft, opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Txt variant="label" numberOfLines={1} maxFontSizeMultiplier={1.3}>
              {t("demo.try")}
            </Txt>
          </Pressable>
        </Animated.View>
      ) : null}
      {begins && !busy ? (
        <Animated.View
          entering={glideIn({ y: below }, 260)}
          exiting={glideOut({ y: below })}
          style={[styles.legal, { bottom: underFloor(insets.bottom) }]}
        >
          {LEGAL.map((page, index) => (
            <Fragment key={page}>
              {index > 0 ? (
                <Txt variant="small" color="muted" style={styles.print} accessible={false}>
                  ·
                </Txt>
              ) : null}
              <Pressable
                accessibilityRole="link"
                hitSlop={{ top: 8, bottom: 14, left: 8, right: 8 }}
                onPress={() => openLegal(page)}
                style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
              >
                <Txt variant="small" color="muted" style={styles.print}>
                  {t(`legal.${page}`)}
                </Txt>
              </Pressable>
            </Fragment>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: spacing.lg },
  // The mark's drawing has air on its left: pulled back so it lines up with the words.
  brand: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginLeft: -6 },
  words: { marginTop: 18, gap: spacing.sm },
  // Small print: there for whoever looks for it, under the two ways in.
  legal: {
    position: "absolute",
    left: 0,
    right: 0,
    height: PRINT_HEIGHT,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    columnGap: 8,
  },
  look: { position: "absolute", left: spacing.md, right: spacing.md, alignItems: "center" },
  pill: {
    height: TOUCH,
    justifyContent: "center",
    paddingHorizontal: spacing.gutter,
    borderRadius: TOUCH / 2,
  },
  print: { fontSize: 12, lineHeight: 16 },
});
