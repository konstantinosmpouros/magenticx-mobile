/**
 * One request, in full, before a yes or a no.
 *
 * A yes sends something out into the world, so it takes a press and hold: a
 * thumb that slips cannot approve.
 */
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import type { CompanionState } from "@/core";
import { fonts, radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { BackBar } from "@/shared/ui/BackBar";
import { HINT_HEIGHT, useDock } from "@/shared/ui/dock";
import { Icon } from "@/shared/ui/Icon";
import { usePanels } from "@/shared/ui/panels";
import { Screen } from "@/shared/ui/Screen";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace, type ApprovalRequest } from "@/shared/workspace";

const RESULT_MS = 2400;

type Decision = "approved" | "denied";

export function ApprovalScreen({ requestId }: { requestId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  /** Kept with its request, which leaves the waiting list the moment it is decided. */
  const [decided, setDecided] = useState<{ decision: Decision; request: ApprovalRequest } | null>(
    null,
  );
  const decision = decided?.decision;
  const settle = useWorkspace((work) => work.settle);
  const found = useWorkspace((work) =>
    work.waiting.find((item) => item.kind === "approval" && item.id === requestId),
  );
  const request = decided?.request ?? (found?.kind === "approval" ? found : null);

  // Settled at once, not when the result leaves the screen: going back early must not ask again.
  const decide = (next: Decision) => {
    if (!request || decided) return;
    setDecided({ decision: next, request });
    settle(requestId);
  };

  useEffect(() => {
    if (!decision) return;
    const timer = setTimeout(() => {
      if (router.canGoBack()) router.back();
      else router.replace("/");
      // On to the next one, when there is a next one.
      if (useWorkspace.getState().waiting.length > 0)
        usePanels.getState().openSheet("notifications");
    }, RESULT_MS);
    return () => clearTimeout(timer);
  }, [decision, router]);

  const mood: CompanionState = decision === "approved" ? "happy" : "idle";
  useDock({
    shape: decision ? "away" : "bar",
    actions:
      request && !decision
        ? {
            left: {
              label: t("approval.deny"),
              icon: "close",
              onPress: () => decide("denied"),
            },
            right: {
              label: t("approval.approve"),
              icon: "check",
              hold: true,
              onPress: () => decide("approved"),
            },
          }
        : undefined,
    pet: decision
      ? { state: mood, label: request?.agent ?? "" }
      : { state: mood, label: t("voice.talk"), onPress: () => router.push("/voice") },
    hint: request && !decision ? t("approval.hint") : undefined,
  });

  const title = { variant: "title", accessibilityRole: "header" } as const;
  if (!request) {
    return (
      <Screen header={<BackBar />}>
        <Txt {...title}>{t("approval.gone")}</Txt>
      </Screen>
    );
  }
  if (decision) {
    return (
      <Screen header={<View style={styles.bar} />}>
        <Animated.View entering={FadeIn} accessibilityLiveRegion="polite">
          <Txt {...title}>
            {decision === "approved"
              ? request.confirmation
              : t("approval.denied", { agent: request.agent })}
          </Txt>
        </Animated.View>
      </Screen>
    );
  }
  return (
    <Screen
      header={
        <BackBar
          title={request.agent}
          onLeft={() => usePanels.getState().openSheet("notifications")}
        />
      }
      above={HINT_HEIGHT}
    >
      <Txt {...title}>{request.ask}</Txt>
      <RequestSheet request={request} />
    </Screen>
  );
}

/** Exactly what will be sent. */
function RequestSheet({ request }: { request: ApprovalRequest }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.sheet, { backgroundColor: colors.soft }]}>
      {request.fields.map((field) => (
        <View key={field.label} style={styles.field}>
          <Txt variant="small" color="muted" style={styles.fieldLabel}>
            {field.label}
          </Txt>
          <Txt variant="small" selectable style={styles.fieldValue}>
            {field.value}
          </Txt>
        </View>
      ))}
      <Txt selectable style={styles.body}>
        {request.body}
      </Txt>
      {request.file ? (
        <View style={styles.file}>
          <Icon name="file" size={20} color={colors.ink} />
          <Txt variant="small" style={styles.fileName}>
            {request.file}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 52 },
  sheet: {
    marginTop: 20,
    paddingHorizontal: 22,
    paddingVertical: 20,
    borderRadius: radius.card,
  },
  field: { flexDirection: "row", gap: 14, paddingBottom: 4 },
  fieldLabel: { minWidth: 56 },
  fieldValue: { flex: 1, fontFamily: fonts.medium },
  body: { marginTop: spacing.md },
  fileName: { fontFamily: fonts.medium },
  file: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 20 },
});
