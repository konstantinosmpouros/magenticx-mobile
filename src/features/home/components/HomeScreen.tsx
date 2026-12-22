/** Home leads with what waits for the person, then what the agents are doing, then the last conversations. */
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, type ScrollViewInstance } from "react-native";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";

import { spacing } from "@/shared/theme/tokens";
import { useDock } from "@/shared/ui/dock";
import { Screen } from "@/shared/ui/Screen";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

import { ApprovalCard } from "./ApprovalCard";
import { QuestionCard } from "./QuestionCard";
import { RecentRow } from "./RecentRow";
import { RunningRow } from "./RunningRow";

const MOVE = LinearTransition.duration(280);

function headlineKey(count: number) {
  if (count === 0) return "home.waitingNone";
  if (count === 1) return "home.waitingOne";
  return count === 2 ? "home.waitingTwo" : "home.waitingMany";
}

export function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const waiting = useWorkspace((work) => work.waiting);
  const running = useWorkspace((work) => work.running);
  const recent = useWorkspace((work) => work.recent);
  const settle = useWorkspace((work) => work.settle);
  const scroll = useRef<ScrollViewInstance>(null);
  const recentTop = useRef(0);
  const [pleased, setPleased] = useState(false);

  useEffect(() => {
    if (!pleased) return;
    const timer = setTimeout(() => setPleased(false), 2000);
    return () => clearTimeout(timer);
  }, [pleased]);

  useDock({
    shape: "bar",
    actions: {
      left: {
        label: t("home.chats"),
        icon: "chats",
        onPress: () => scroll.current?.scrollTo({ y: recentTop.current, animated: true }),
      },
      right: { label: t("home.write"), icon: "pen", onPress: () => router.push("/chat/new") },
    },
    pet: {
      state: pleased ? "happy" : "idle",
      label: t("voice.talk"),
      onPress: () => router.push("/voice"),
    },
  });

  return (
    <Screen scrollRef={scroll}>
      <Txt variant="title" accessibilityRole="header" style={styles.headline}>
        {t(headlineKey(waiting.length), { number: waiting.length })}
      </Txt>
      <View style={styles.waiting}>
        {waiting.map((item) => (
          <Animated.View key={item.id} layout={MOVE} exiting={FadeOut.duration(160)}>
            {item.kind === "approval" ? (
              <ApprovalCard request={item} onPress={() => router.push(`/approvals/${item.id}`)} />
            ) : (
              <QuestionCard
                request={item}
                onAnswer={() => {
                  settle(item.id);
                  setPleased(true);
                }}
              />
            )}
          </Animated.View>
        ))}
      </View>
      {running.length > 0 ? (
        <Animated.View layout={MOVE} style={styles.section}>
          <Txt variant="label" accessibilityRole="header">
            {t("home.running")}
          </Txt>
          {running.map((job) => (
            <RunningRow key={job.id} job={job} />
          ))}
        </Animated.View>
      ) : null}
      <Animated.View
        layout={MOVE}
        style={styles.section}
        onLayout={(event) => {
          recentTop.current = event.nativeEvent.layout.y;
        }}
      >
        <Txt variant="label" accessibilityRole="header">
          {t("home.recent")}
        </Txt>
        <View>
          {recent.map((item) => (
            <RecentRow key={item.id} item={item} onPress={() => router.push(`/chat/${item.id}`)} />
          ))}
        </View>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headline: { marginTop: 22, marginBottom: spacing.lg, maxWidth: 280 },
  waiting: { gap: 10 },
  section: { paddingTop: spacing.xl, gap: spacing.md },
});
