/** One conversation: the messages, the agent's next step, and the dock as its composer. */
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, StyleSheet, View, type FlatListInstance } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { BackBar } from "@/shared/ui/BackBar";
import { useDock, useFilesHeight } from "@/shared/ui/dock";
import { useDockSpace } from "@/shared/ui/Screen";
import type { PickedFile } from "@/shared/attachments";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace, type ChatMessage } from "@/shared/workspace";

import { useAnswerMood } from "../hooks/useAnswerMood";
import { JobProgress } from "./JobProgress";
import { MessageRow } from "./MessageRow";

const NONE: ChatMessage[] = [];
/** Closer to the end than this, the list keeps following the answer. */
const FOLLOW_DISTANCE = 120;

export function ChatScreen({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const paddingBottom = useDockSpace(useFilesHeight());
  const conversation = useWorkspace((work) => work.conversations[conversationId]);
  const sendTo = useWorkspace((work) => work.send);
  const read = useWorkspace((work) => work.read);
  const choose = useWorkspace((work) => work.choose);
  const messages = conversation?.messages ?? NONE;
  const mood = useAnswerMood(messages);
  const list = useRef<FlatListInstance>(null);
  const following = useRef(true);
  const opened = useRef(false);

  // Also when a new message comes while it is open.
  useEffect(() => read(conversationId), [read, conversationId, messages]);

  const send = (text: string, files?: PickedFile[]) => {
    following.current = true;
    sendTo(conversationId, text, files);
  };
  const follow = () => {
    if (!following.current || messages.length === 0) return;
    list.current?.scrollToEnd({ animated: opened.current });
    opened.current = true;
  };

  useDock({
    shape: "composer",
    composer: conversation ? { placeholder: t("chat.message"), onSend: send } : undefined,
    pet: {
      state: mood,
      label: t("voice.talk"),
      onPress: () => {
        // Voice goes on with whoever this conversation is with.
        if (conversation) choose(conversation.agent);
        router.push("/voice");
      },
    },
  });

  const suggestion = conversation?.suggestion;
  const job = conversation?.job;
  return (
    <View style={[styles.fill, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <BackBar title={conversation?.agent} />
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(message) => message.id}
          renderItem={({ item }) => <MessageRow message={item} />}
          contentContainerStyle={[styles.content, { paddingBottom }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onContentSizeChange={follow}
          onLayout={follow}
          onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
            const left = contentSize.height - contentOffset.y - layoutMeasurement.height;
            following.current = left < FOLLOW_DISTANCE;
          }}
          scrollEventThrottle={32}
          ListEmptyComponent={
            <Txt variant="title" accessibilityRole="header">
              {conversation ? t("chat.empty") : t("chat.missing")}
            </Txt>
          }
          ListFooterComponent={
            job ? (
              <JobProgress job={job} />
            ) : suggestion ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => send(suggestion)}
                style={({ pressed }) => [
                  styles.next,
                  { borderColor: colors.ink, backgroundColor: pressed ? colors.soft : undefined },
                ]}
              >
                <Txt variant="label">{suggestion}</Txt>
              </Pressable>
            ) : undefined
          }
        />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.md, gap: 20 },
  next: {
    alignSelf: "flex-start",
    minHeight: 46,
    justifyContent: "center",
    paddingHorizontal: 18,
    borderRadius: 23,
    borderWidth: 1.5,
  },
});
