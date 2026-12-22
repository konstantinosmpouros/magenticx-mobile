/** One conversation: the messages, the answer as it is written, and the dock as its composer. */
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, StyleSheet, View, type FlatListInstance } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { PickedFile } from "@/shared/attachments";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { BackBar } from "@/shared/ui/BackBar";
import { useDock, useFilesHeight } from "@/shared/ui/dock";
import { LoadState } from "@/shared/ui/LoadState";
import { useDockSpace } from "@/shared/ui/Screen";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace, type ChatMessage } from "@/shared/workspace";

import { jobOf } from "../answer";
import { useAnswerMood } from "../hooks/useAnswerMood";
import { JobProgress } from "./JobProgress";
import { MessageRow } from "./MessageRow";

const NONE: ChatMessage[] = [];
/** Closer to the end than this, the list keeps following the answer. */
const FOLLOW_DISTANCE = 120;

type ChatScreenProps = {
  /** As the route has it: a conversation that began here was opened before the platform named it. */
  conversationId: string;
};

export function ChatScreen({ conversationId: opened }: ChatScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const paddingBottom = useDockSpace(useFilesHeight());
  const conversationId = useWorkspace((work) => work.renamed[opened] ?? opened);
  const conversation = useWorkspace((work) => work.conversations[conversationId]);
  const open = useWorkspace((work) => work.open);
  const stop = useWorkspace((work) => work.stop);
  const sendTo = useWorkspace((work) => work.send);
  const read = useWorkspace((work) => work.read);
  const choose = useWorkspace((work) => work.choose);
  const messages = conversation?.messages ?? NONE;
  const mood = useAnswerMood(messages);
  const list = useRef<FlatListInstance>(null);
  const following = useRef(true);

  useEffect(() => void open(conversationId), [open, conversationId]);
  // Also when a new message comes while it is open.
  useEffect(() => read(conversationId), [read, conversationId, messages]);

  const last = messages.at(-1);
  const answer = last?.role === "assistant" && last.running ? last : undefined;
  const job = answer && jobOf(answer.timeline);
  const talking = Boolean(answer) || (last?.role === "user" && last.sending === true);

  const send = (text: string, files?: PickedFile[]) => {
    following.current = true;
    sendTo(conversationId, text, files);
  };
  const follow = () => {
    if (!following.current || messages.length === 0) return;
    // A conversation opens at its end. Only what is said now moves there before the eyes.
    list.current?.scrollToEnd({ animated: talking });
  };

  useDock({
    shape: "composer",
    composer:
      conversation?.state === "ready"
        ? {
            placeholder: t("chat.message"),
            onSend: send,
            onStop: answer ? () => stop(conversationId) : undefined,
          }
        : undefined,
    pet: {
      state: mood,
      label: t("voice.talk"),
      onPress: () => {
        // Voice goes on with whoever this conversation is with.
        if (conversation) choose(conversation.agent.id);
        router.push("/voice");
      },
    },
  });

  const state = conversation?.state ?? "loading";
  return (
    <View style={[styles.fill, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <BackBar title={conversation?.agent.name} />
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(message) => message.id}
          renderItem={({ item }) => <MessageRow message={item} conversationId={conversationId} />}
          contentContainerStyle={[styles.content, { paddingBottom }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onContentSizeChange={follow}
          onLayout={follow}
          onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
            const left = contentSize.height - contentOffset.y - layoutMeasurement.height;
            // The list also moves by itself as it grows: only a hand leaves the end.
            if (left < FOLLOW_DISTANCE) following.current = true;
          }}
          onScrollBeginDrag={() => {
            following.current = false;
          }}
          scrollEventThrottle={32}
          ListEmptyComponent={
            state === "ready" || state === "missing" ? (
              <Txt variant="title" accessibilityRole="header">
                {t(state === "ready" ? "chat.empty" : "chat.missing")}
              </Txt>
            ) : (
              <LoadState state={state} onRetry={() => void open(conversationId)} />
            )
          }
          ListFooterComponent={job ? <JobProgress job={job} /> : undefined}
        />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.md, gap: 20 },
});
