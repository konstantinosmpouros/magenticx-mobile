/** What waits for the person: approvals to open and questions to answer on the spot. Nothing else belongs here. */
import { useRouter, type Href } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import { spacing } from "@/shared/theme/tokens";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";
import { ApprovalCard, QuestionCard } from "@/shared/ui/waiting";
import { useWorkspace } from "@/shared/workspace";

const MOVE = LinearTransition.duration(280);

export function NotificationsSheet() {
  const { t } = useTranslation();
  const router = useRouter();
  const open = usePanels((panels) => panels.sheet === "notifications");
  const closeSheet = usePanels((panels) => panels.closeSheet);
  const closeAll = usePanels((panels) => panels.closeAll);
  const waiting = useWorkspace((work) => work.waiting);
  const look = useWorkspace((work) => work.look);
  useEffect(() => {
    if (open) void look();
  }, [open, look]);
  const go = (path: Href) => {
    closeAll();
    router.push(path);
  };
  return (
    <Sheet open={open} title={t("notifications.title")} onClose={closeSheet}>
      <View style={styles.cards}>
        {waiting.map((item) => (
          <Animated.View key={item.id} layout={MOVE} exiting={FadeOut.duration(160)}>
            {item.kind === "approval" ? (
              <ApprovalCard
                named
                request={item}
                onPress={() => go(`/approvals/${encodeURIComponent(item.id)}?from=notifications`)}
              />
            ) : (
              <QuestionCard request={item} onOpen={() => go(`/chat/${item.conversationId}`)} />
            )}
          </Animated.View>
        ))}
        {waiting.length === 0 ? (
          <Animated.View entering={FadeIn} accessibilityLiveRegion="polite">
            <Txt color="muted" style={styles.none}>
              {t("notifications.none")}
            </Txt>
          </Animated.View>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  cards: { gap: 10 },
  none: { paddingHorizontal: 10, paddingBottom: spacing.lg },
});
