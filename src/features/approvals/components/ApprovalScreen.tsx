/**
 * One request, in full, before a yes or a no.
 *
 * A yes sends something out into the world, so it takes a press and hold: a
 * thumb that slips cannot approve. An agent may ask for several things at once:
 * each gets its own yes or no, and they leave together after the last one.
 *
 * Someone may have ten of these to answer, so nothing stands in between: once
 * it has arrived, the next one of the conversation comes in here, or the
 * conversation itself. Two of them can look the same, so the pet answers each
 * yes and no over what comes next (`nod`), and the next one comes in from the side.
 */
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, { FadeInRight } from "react-native-reanimated";

import { hasApprovalDetail } from "@/core";
import { BackBar } from "@/shared/ui/BackBar";
import { HINT_HEIGHT, nod, useDock } from "@/shared/ui/dock";
import { usePanels } from "@/shared/ui/panels";
import { Screen } from "@/shared/ui/Screen";
import { ServerMark } from "@/shared/ui/ServerMark";
import { Txt } from "@/shared/ui/Txt";
import { dotted, useProblem, useRequest, useWhere } from "@/shared/ui/waiting";
import { useWorkspace, type ApprovalRequest } from "@/shared/workspace";

import { RequestDetail } from "./RequestDetail";

type Decision = "approve" | "reject";
/** What a screen reader says at the end, for one decision or for several. The others see it. */
type Outcome = "approved" | "denied" | "mixed";
const outcomeOf = (decisions: Decision[]): Outcome =>
  !decisions.includes("reject") ? "approved" : decisions.includes("approve") ? "mixed" : "denied";

type ApprovalScreenProps = {
  requestId: string;
  /** Opened from the panel of what waits, so back is there. */
  fromNotifications?: boolean;
};

export function ApprovalScreen({ requestId, fromNotifications = false }: ApprovalScreenProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const decide = useWorkspace((work) => work.decide);
  const found = useWorkspace((work) => work.waiting.find((item) => item.id === requestId));
  /** Kept here once decided, because then it leaves the list of what waits. */
  const [held, setHeld] = useState<ApprovalRequest | null>(null);
  const [made, setMade] = useState<Decision[]>([]);
  const [done, setDone] = useState<Outcome | null>(null);
  const request = found?.kind === "approval" ? found : held;
  const { agent } = useWhere(request);
  const problem = useProblem(request);
  const summaries = useRequest(request?.content);
  const summary = summaries[Math.min(made.length, summaries.length - 1)];
  const sending = Boolean(held) && !problem;

  /** The word over the pet. Of several, also which one it was. */
  const answered = (decision: Decision) => {
    const yes = decision === "approve";
    const word = t(yes ? "approval.yes" : "approval.no");
    const step = t("question.step", { number: made.length + 1, total: summaries.length });
    const said = summaries.length > 1 ? `${word} · ${step}` : word;
    nod(yes, said);
    return said;
  };

  const say = async (decision: Decision) => {
    if (!request || sending) return;
    const decisions = [...made, decision];
    if (decisions.length < summaries.length) {
      AccessibilityInfo.announceForAccessibility(answered(decision));
      return setMade(decisions);
    }
    setHeld(request);
    if (await decide(request.id, decisions)) {
      answered(decision);
      setDone(outcomeOf(decisions));
    }
    // It did not arrive: the last question is asked again, with the reason.
    else setHeld(null);
  };

  useEffect(() => {
    if (!done) return;
    AccessibilityInfo.announceForAccessibility(t(`approval.${done}`, { agent }));
    const { waiting } = useWorkspace.getState();
    const next = waiting.find(
      (item) =>
        item.kind === "approval" &&
        item.id !== requestId &&
        item.conversationId === held?.conversationId,
    );
    if (next) {
      const from = fromNotifications ? "?from=notifications" : "";
      return router.replace(`/approvals/${encodeURIComponent(next.id)}${from}`);
    }
    if (router.canGoBack()) router.back();
    else router.replace("/");
    if (fromNotifications && waiting.length > 0) usePanels.getState().openSheet("notifications");
  }, [done, held, agent, requestId, fromNotifications, router, t]);

  const asking = Boolean(request) && !done && !sending;
  useDock({
    shape: "bar",
    actions: asking
      ? {
          left: {
            label: t("approval.deny"),
            icon: "close",
            onPress: () => void say("reject"),
          },
          right: {
            label: t("approval.approve"),
            icon: "check",
            hold: true,
            onPress: () => void say("approve"),
          },
        }
      : undefined,
    pet: {
      state: sending && !done ? "thinking" : "idle",
      label: t("voice.talk"),
      onPress: () => router.push("/voice"),
    },
    hint: asking ? t("approval.hint") : undefined,
  });

  const title = { variant: "title", accessibilityRole: "header" } as const;
  if (!request) {
    return (
      <Screen header={<BackBar />}>
        <Txt {...title}>{t("approval.gone")}</Txt>
      </Screen>
    );
  }
  return (
    <Screen
      // Each one is read from its top.
      key={made.length}
      header={
        <BackBar
          title={agent}
          onLeft={
            fromNotifications ? () => usePanels.getState().openSheet("notifications") : undefined
          }
        />
      }
      above={HINT_HEIGHT}
    >
      <Animated.View entering={made.length > 0 ? FadeInRight.duration(220) : undefined}>
        {summaries.length > 1 ? (
          <Txt variant="small" color="muted" style={styles.step}>
            {t("question.step", { number: made.length + 1, total: summaries.length })}
          </Txt>
        ) : null}
        <View style={styles.what}>
          {summary.site ? <ServerMark site={summary.site} size={34} /> : null}
          <Txt {...title} style={styles.words}>
            {dotted(summary.title)}
          </Txt>
        </View>
        {problem ? (
          <Txt color="muted" accessibilityLiveRegion="polite" style={styles.problem}>
            {problem}
          </Txt>
        ) : null}
        {hasApprovalDetail(summary) ? (
          <RequestDetail
            summary={summary}
            onRead={(field) =>
              router.push({
                pathname: "/approvals/text",
                params: { id: requestId, at: summaries.indexOf(summary), field },
              })
            }
          />
        ) : null}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: { marginBottom: 6 },
  what: { flexDirection: "row", gap: 12 },
  words: { flex: 1 },
  problem: { marginTop: 10 },
});
