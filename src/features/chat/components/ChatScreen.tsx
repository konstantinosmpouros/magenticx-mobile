/** One conversation: the messages, the answer as it is written, and the dock as its composer. */
import { useIsFocused, useRouter } from "expo-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, FlatList, StyleSheet, View, type FlatListInstance } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { PickedFile } from "@/shared/attachments";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { useDock, useDockGrowth } from "@/shared/ui/dock";
import { LoadState } from "@/shared/ui/LoadState";
import { useDockSpace } from "@/shared/ui/Screen";
import { Finding } from "@/shared/ui/Found";
import { Txt } from "@/shared/ui/Txt";
import { ApprovalCard, QuestionCard } from "@/shared/ui/waiting";
import { useReading } from "@/shared/voice";
import { useWorkspace, type ChatMessage, type UserMessage } from "@/shared/workspace";

import { jobOf } from "../answer";
import { useAnswerMood } from "../hooks/useAnswerMood";
import { useFind } from "../hooks/useFind";
import { ServerNames, useServers } from "../hooks/useServers";
import { Sources, useSources } from "../hooks/useSources";
import { useLooks } from "../look";
import { ChatBar } from "./ChatBar";
import { FindBar } from "./FindBar";
import { JobProgress } from "./JobProgress";
import { LookPanel } from "./looks/LookPanel";
import { MessageRow } from "./MessageRow";

const NONE: ChatMessage[] = [];
/** Closer to the end than this, the list keeps following the answer. */
const FOLLOW_DISTANCE = 120;
/** The time messages far away take to be drawn. */
const NEAR_MS = 120;

type ChatScreenProps = {
  /** As the route has it: a conversation that began here was opened before the platform named it. */
  conversationId: string;
};

export function ChatScreen({ conversationId: opened }: ChatScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const paddingBottom = useDockSpace(useDockGrowth());
  const conversationId = useWorkspace((work) => work.renamed[opened] ?? opened);
  const conversation = useWorkspace((work) => work.conversations[conversationId]);
  const open = useWorkspace((work) => work.open);
  const stop = useWorkspace((work) => work.stop);
  const sendTo = useWorkspace((work) => work.send);
  const edit = useWorkspace((work) => work.edit);
  const read = useWorkspace((work) => work.read);
  const face = useWorkspace((work) => work.face);
  const choose = useWorkspace((work) => work.choose);
  const reply = useWorkspace((work) => work.answer);
  const waiting = useWorkspace((work) => work.waiting).filter(
    (item) => item.conversationId === conversationId,
  );
  /** The question the bar answers, in the person's own words. */
  const question = waiting.find((item) => item.kind === "question");
  const messages = conversation?.messages ?? NONE;
  const mood = useAnswerMood(messages);
  const list = useRef<FlatListInstance>(null);
  const following = useRef(true);
  /** The list moves by the person's hand, or from its last push. */
  const pushed = useRef(false);
  const [editing, setEditing] = useState<UserMessage | null>(null);
  const { find, start: startFinding, index: found } = useFind(messages);
  const focused = useIsFocused();
  const sources = useSources(conversationId, messages);
  const servers = useServers();
  const looks = useLooks();
  const { look } = looks;
  const saved = conversation?.saved;

  // While it is in front it is told what goes on in it, also by itself.
  useEffect(() => {
    if (focused && saved !== undefined) return face(conversationId);
  }, [focused, saved, face, conversationId]);
  useEffect(() => void open(conversationId), [open, conversationId]);
  // Also when a new message comes while it is open.
  useEffect(() => read(conversationId), [read, conversationId, messages]);

  // What is read aloud belongs to the conversation in front.
  useEffect(() => {
    if (focused) return () => useReading.getState().stop();
  }, [focused, conversationId]);
  useEffect(() => {
    if (found < 0) return;
    following.current = false;
    list.current?.scrollToIndex({ index: found, viewPosition: 0, viewOffset: 12 });
  }, [found]);

  // Android's back leaves what is open in here before it leaves the conversation.
  const step = useEffectEvent(() => {
    if (find) find.close();
    else setEditing(null);
  });
  const inside = Boolean(find ?? editing);
  useEffect(() => {
    if (!inside || !focused) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      step();
      return true;
    });
    return () => back.remove();
  }, [inside, focused]);

  const last = messages.at(-1);
  const answer = last?.role === "assistant" && last.running ? last : undefined;
  const job = answer && jobOf(answer.timeline);
  const talking = Boolean(answer) || (last?.role === "user" && last.sending === true);

  const send = (text: string, files?: PickedFile[]) => {
    following.current = true;
    if (editing) {
      setEditing(null);
      edit(conversationId, editing.id, text);
    } else sendTo(conversationId, text, files);
  };
  const follow = () => {
    if (!following.current || messages.length === 0) return;
    // A conversation opens at its end. Only what is said now moves there before the eyes.
    // The list's own way to the end forgets the room left for the dock, and stops behind it.
    list.current?.getNativeScrollRef()?.scrollToEnd({ animated: talking });
  };

  const talk = () => {
    // Voice goes on with whoever this conversation is with.
    if (conversation) choose(conversation.agent.id);
    router.push(`/voice?conversation=${encodeURIComponent(conversationId)}`);
  };
  useDock({
    shape: "composer",
    composer:
      conversation?.state === "ready"
        ? {
            placeholder: t(question ? "question.own" : editing ? "actions.edit" : "chat.message"),
            wordsOnly: Boolean(question),
            onSend: question ? (text) => void reply(question.id, { selected: [], text }) : send,
            onStop: answer && !question ? () => stop(conversationId) : undefined,
            onTalk: talk,
            editing: editing
              ? { id: editing.id, text: editing.text, onCancel: () => setEditing(null) }
              : undefined,
          }
        : undefined,
    pet: { state: mood, label: t("voice.talk"), onPress: talk },
  });

  const state = conversation?.state ?? "loading";
  return (
    <Sources value={sources}>
      <ServerNames value={servers}>
        <View style={[styles.fill, { backgroundColor: colors.background, paddingTop: insets.top }]}>
          {find ? (
            <FindBar {...find} />
          ) : (
            <ChatBar conversationId={conversationId} onFind={startFinding} />
          )}
          <Finding value={find?.query ?? ""}>
            <KeyboardAvoidingView behavior="padding" style={styles.fill}>
              <FlatList
                ref={list}
                data={messages}
                keyExtractor={(message) => message.id}
                renderItem={({ item, index }) => (
                  <MessageRow
                    message={item}
                    conversationId={conversationId}
                    ends={messages[index + 1]?.role !== "assistant"}
                    onEdit={setEditing}
                    onLook={look}
                  />
                )}
                onScrollToIndexFailed={({ index, averageItemLength }) => {
                  // Not drawn yet: go near it, and try again once it is.
                  list.current?.scrollToOffset({
                    offset: averageItemLength * index,
                    animated: false,
                  });
                  setTimeout(() => {
                    list.current?.scrollToIndex({ index, viewPosition: 0, viewOffset: 12 });
                  }, NEAR_MS);
                }}
                contentContainerStyle={[styles.content, { paddingBottom }]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                onContentSizeChange={follow}
                onLayout={follow}
                onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
                  const left = contentSize.height - contentOffset.y - layoutMeasurement.height;
                  // The list also moves by itself as it grows: only a hand leaves the end.
                  if (left < FOLLOW_DISTANCE) following.current = true;
                  else if (pushed.current) following.current = false;
                }}
                onScrollBeginDrag={() => {
                  following.current = false;
                  pushed.current = true;
                }}
                onScrollEndDrag={() => {
                  pushed.current = false;
                }}
                onMomentumScrollBegin={() => {
                  pushed.current = true;
                }}
                onMomentumScrollEnd={() => {
                  pushed.current = false;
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
                ListFooterComponent={
                  waiting.length > 0 ? (
                    <View style={styles.waiting}>
                      {waiting.map((item) =>
                        item.kind === "approval" ? (
                          <ApprovalCard
                            key={item.id}
                            request={item}
                            onPress={() => router.push(`/approvals/${encodeURIComponent(item.id)}`)}
                          />
                        ) : (
                          <QuestionCard key={item.id} request={item} />
                        ),
                      )}
                    </View>
                  ) : job ? (
                    <JobProgress job={job} />
                  ) : undefined
                }
              />
            </KeyboardAvoidingView>
          </Finding>
        </View>
        <LookPanel looks={looks} conversationId={conversationId} messages={messages} />
      </ServerNames>
    </Sources>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  waiting: { gap: 10 },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.md, gap: 20 },
});
