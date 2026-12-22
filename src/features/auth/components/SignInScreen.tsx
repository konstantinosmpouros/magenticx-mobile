/**
 * Signing in: the pet sleeps until you do.
 *
 * The magnet is open, its two sides are the two ways in. Once you are in, the pet
 * wakes and the magnet closes around it, which is the home screen's dock.
 */
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { CompanionState } from "@/core";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { BrandMark } from "@/shared/ui/BrandMark";
import { useDock, type DockAction } from "@/shared/ui/dock";
import { Txt } from "@/shared/ui/Txt";

import { useSignIn, type SignInPhase } from "../hooks/useSignIn";
import { ProviderMark, type Provider } from "./ProviderMark";

const MOOD: Record<SignInPhase, CompanionState> = {
  asleep: "sleeping",
  waiting: "waking",
  signedIn: "happy",
  denied: "sad",
  offline: "sad",
  failed: "sad",
};

const NAMES: Record<Provider, string> = { microsoft: "Microsoft", oracle: "Oracle" };

export function SignInScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { phase, start } = useSignIn();
  const busy = phase === "waiting" || phase === "signedIn";

  const action = (provider: Provider): DockAction => ({
    label: NAMES[provider],
    spoken: t("signIn.with", { name: NAMES[provider] }),
    icon: <ProviderMark provider={provider} />,
    onPress: () => void start(provider),
  });
  useDock({
    shape: busy ? "away" : "open",
    actions: busy ? undefined : { left: action("microsoft"), right: action("oracle") },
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: spacing.lg },
  // The mark's drawing has air on its left: pulled back so it lines up with the words.
  brand: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginLeft: -6 },
  words: { marginTop: 18, gap: spacing.sm },
});
