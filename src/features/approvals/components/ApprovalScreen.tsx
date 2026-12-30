/**
 * One request, in full, before a yes or a no.
 *
 * A yes sends something out into the world, so it takes a press and hold: a
 * thumb that slips cannot approve. An agent may ask for several things at once:
 * each gets its own yes or no, and they leave together after the last one.
 */
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { hasApprovalDetail } from "@/core";
import { BackBar } from "@/shared/ui/BackBar";
import { HINT_HEIGHT, useDock } from "@/shared/ui/dock";
import { usePanels } from "@/shared/ui/panels";
import { Screen } from "@/shared/ui/Screen";
import { ServerMark } from "@/shared/ui/ServerMark";
import { Txt } from "@/shared/ui/Txt";
import { dotted, useProblem, useRequest, useWhere } from "@/shared/ui/waiting";
import { useWorkspace, type ApprovalRequest } from "@/shared/workspace";

import { RequestDetail } from "./RequestDetail";

const RESULT_MS = 2400;

type Decision = "approve" | "reject";
/** What the screen says at the end, for one decision or for several. */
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

  const say = async (decision: Decision) => {
    if (!request || sending) return;
    const decisions = [...made, decision];
    if (decisions.length < summaries.length) return setMade(decisions);
    setHeld(request);
    if (await decide(request.id, decisions)) setDone(outcomeOf(decisions));
    // It did not arrive: the last question is asked again, with the reason.
    else setHeld(null);
  };

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => {
      if (router.canGoBack()) router.back();
      else router.replace("/");
      // On to the next one, when there is a next one.
      if (fromNotifications && useWorkspace.getState().waiting.length > 0)
        usePanels.getState().openSheet("notifications");
    }, RESULT_MS);
    return () => clearTimeout(timer);
  }, [done, fromNotifications, router]);

  const asking = Boolean(request) && !done && !sending;
  useDock({
    shape: done ? "away" : "bar",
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
    pet: done
      ? { state: done === "denied" ? "idle" : "happy", label: agent }
      : {
          state: sending ? "thinking" : "idle",
          label: t("voice.talk"),
          onPress: () => router.push("/voice"),
        },
    hint: asking ? t("approval.hint") : undefined,
  });

  const title = { variant: "title", accessibilityRole: "header" } as const;
  if (done) {
    return (
      <Screen header={<View style={styles.bar} />}>
        <Animated.View entering={FadeIn} accessibilityLiveRegion="polite">
          <Txt {...title}>{t(`approval.${done}`, { agent })}</Txt>
        </Animated.View>
      </Screen>
    );
  }
  if (!request) {
    return (
      <Screen header={<BackBar />}>
        <Txt {...title}>{t("approval.gone")}</Txt>
      </Screen>
    );
  }
  return (
    <Screen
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { height: 52 },
  step: { marginBottom: 6 },
  what: { flexDirection: "row", gap: 12 },
  words: { flex: 1 },
  problem: { marginTop: 10 },
});
