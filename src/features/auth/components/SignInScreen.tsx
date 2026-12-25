/**
 * Signing in: the pet passes its time playing on the two ways in.
 *
 * They are the two sides of the open magnet. Once you are in, the magnet closes
 * around the pet, which is the home screen's dock.
 */
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { CompanionState } from "@/core";
import { LEGAL, openLegal } from "@/shared/pages";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { BrandMark } from "@/shared/ui/BrandMark";
import { PRINT_HEIGHT, underFloor, useDock, type DockAction } from "@/shared/ui/dock";
import { Txt } from "@/shared/ui/Txt";

import { useSignIn, type SignInPhase } from "../hooks/useSignIn";
import { PROVIDER_NAMES, ProviderMark, type Provider } from "@/shared/ui/ProviderMark";

const MOOD: Record<SignInPhase, CompanionState> = {
  ready: "idle",
  waiting: "thinking",
  signedIn: "happy",
  denied: "sad",
  closing: "sad",
  offline: "sad",
  failed: "sad",
};

export function SignInScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { phase, caught, start } = useSignIn();
  const busy = phase === "waiting" || phase === "signedIn";

  const action = (provider: Provider): DockAction => ({
    label: PROVIDER_NAMES[provider],
    spoken: t("signIn.with", { name: PROVIDER_NAMES[provider] }),
    icon: <ProviderMark provider={provider} />,
    onPress: () => void start(provider),
  });
  useDock({
    // After a refusal it is sorry, not playful.
    shape: caught ? "caught" : busy ? "away" : phase === "ready" ? "play" : "open",
    actions: busy ? undefined : { left: action("microsoft"), right: action("oracle") },
    under: PRINT_HEIGHT,
    pet: { state: MOOD[phase], label: t("signIn.pet") },
  });

  return (
    <View
      style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 14 }]}
    >
      <View style={styles.brand}>
        <BrandMark size={36} />
        <Txt variant="label">{t("app.name")}</Txt>
      </View>
      <Animated.View
        key={phase}
        entering={FadeIn}
        accessibilityLiveRegion="polite"
        style={styles.words}
      >
        <Txt variant="title" accessibilityRole="header">
          {t(`signIn.${phase}.title`)}
        </Txt>
        <Txt variant="small" color="muted">
          {t(`signIn.${phase}.body`)}
        </Txt>
      </Animated.View>
      <View style={[styles.legal, { bottom: underFloor(insets.bottom) }]}>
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
      </View>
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
  print: { fontSize: 12, lineHeight: 16 },
});
