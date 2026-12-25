/** Where a guest of the demo wants more than it can do: the two ways to sign in, over what they were doing. */
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { useSession } from "@/shared/session";
import { spacing, TOUCH } from "@/shared/theme/tokens";
import { Button } from "@/shared/ui/Button";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { PROVIDER_NAMES, ProviderMark, type Provider } from "@/shared/ui/ProviderMark";
import { Txt } from "@/shared/ui/Txt";

import { signInWith, type SignInResult } from "../api";

const PROVIDERS: Provider[] = ["microsoft", "oracle"];

export function AccountSheet() {
  const { t } = useTranslation();
  const router = useRouter();
  const open = usePanels((panels) => panels.sheet === "account");
  const close = usePanels((panels) => panels.closeSheet);
  const closeAll = usePanels((panels) => panels.closeAll);
  const enter = useSession((session) => session.open);
  const [result, setResult] = useState<SignInResult | "waiting" | null>(null);
  const waiting = result === "waiting";

  const start = async (provider: Provider) => {
    setResult("waiting");
    const next = await signInWith(provider);
    // Closing the browser is a choice, not an error.
    setResult(next === "cancelled" || next === "signedIn" ? null : next);
    if (next !== "signedIn") return;
    closeAll();
    // What is open here is the guest's, and goes with them.
    router.dismissTo("/");
    enter();
  };
  return (
    <Sheet open={open} title={t("demo.account.title")} onClose={close}>
      <Txt variant="small" color="muted" accessibilityLiveRegion="polite" style={styles.line}>
        {t(result ? `signIn.${result}.title` : "demo.account.line")}
      </Txt>
      <View style={styles.ways}>
        {PROVIDERS.map((provider) => (
          <Button
            key={provider}
            label={PROVIDER_NAMES[provider]}
            icon={<ProviderMark provider={provider} />}
            disabled={waiting}
            onPress={() => void start(provider)}
          />
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={close}
        style={({ pressed }) => [styles.back, { opacity: pressed ? 0.5 : 1 }]}
      >
        <Txt variant="label">{t("demo.account.back")}</Txt>
      </Pressable>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  line: { paddingHorizontal: 10 },
  ways: { flexDirection: "row", gap: 10, marginTop: spacing.lg },
  back: { alignSelf: "center", height: TOUCH, justifyContent: "center", marginTop: spacing.sm },
});
