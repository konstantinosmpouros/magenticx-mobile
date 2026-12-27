/** One conversation: the messages, the answer as it is written, and the dock as its composer. */
import { useIsFocused, useRouter } from "expo-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BackHandler,
  FlatList,
  StyleSheet,
  View,
  type FlatListInstance,
  type NativeScrollEvent,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAim } from "@/shared/commands";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { LoadState } from "@/shared/ui/LoadState";
import { Finding } from "@/shared/ui/Found";
import { Txt } from "@/shared/ui/Txt";
import { ApprovalCard, QuestionCard } from "@/shared/ui/waiting";
import { useReading } from "@/shared/voice";
import { useWorkspace, type ChatMessage, type UserMessage } from "@/shared/workspace";

import { jobOf } from "../answer";
import { useAnswerMood } from "../hooks/useAnswerMood";
import { useConversation } from "../hooks/useConversation";
import { ROLL_MS, useDockRoom } from "../hooks/useDockRoom";
import { useFind } from "../hooks/useFind";
import { ServerNames, useServers } from "../hooks/useServers";
import { Sources, useSources } from "../hooks/useSources";
import { useLooks } from "../look";
import { ChatBar } from "./ChatBar";
import { ChatDock } from "./ChatDock";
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

const isAtEnd = ({ contentOffset, contentSize, layoutMeasurement }: NativeScrollEvent) =>
  contentSize.height - contentOffset.y - layoutMeasurement.height < FOLLOW_DISTANCE;

export function ChatScreen({ conversationId: opened }: ChatScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const conversationId = useWorkspace((work) => work.renamed[opened] ?? opened);
  const focused = useIsFocused();
  const conversation = useConversation(conversationId, focused);
  const open = useWorkspace((work) => work.open);
  const read = useWorkspace((work) => work.read);
  const face = useWorkspace((work) => work.face);
  const unread = useWorkspace((work) =>
    work.recent.some((row) => row.id === conversationId && row.unread),
  );
  const waiting = useWorkspace((work) => work.waiting).filter(
    (item) => item.conversationId === conversationId,
  );
  /** The question the bar answers, in the person's own words. */
  const question = waiting.find((item) => item.kind === "question");
  // Behind another screen nothing is written here, so there is nothing to follow either.
  const { aim, direct } = useAim(focused ? conversationId : undefined);
  const messages = conversation?.messages ?? NONE;
  const mood = useAnswerMood(messages);
  const list = useRef<FlatListInstance>(null);
  const following = useRef(true);
  const settling = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The list moves by the person's hand, or from its last push. */
  const pushed = useRef(false);
  const [editing, setEditing] = useState<UserMessage | null>(null);
  const { find, start: startFinding, index: found } = useFind(messages);
  const sources = useSources(conversationId, messages);
  const servers = useServers();
  const looks = useLooks();
  const { look } = looks;
  const saved = conversation?.saved;

  // While it is in front it is told what goes on in it, also by itself.
  useEffect(() => {
    if (focused && saved !== undefined) return face(conversationId);
  }, [focused, saved, face, conversationId]);
  // Also when it comes back in front: what waited may have been sent meanwhile.
  useEffect(() => {
    if (focused) void open(conversationId);
  }, [focused, open, conversationId]);
  // Also when a new message comes while it is open, or is heard in the voice in front of it.
  useEffect(() => {
    if (unread) read(conversationId);
  }, [unread, read, conversationId]);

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

  useEffect(() => () => clearTimeout(settling.current), []);

  const last = messages.at(-1);
  const answer = last?.role === "assistant" && last.running ? last : undefined;
  const job = answer && jobOf(answer.timeline);
  const talking = Boolean(answer) || (last?.role === "user" && last.sending === true);
  const room = useDockRoom({ list, following, talking });

  const toEnd = () => {
    following.current = true;
  };
  const follow = () => {
    if (messages.length === 0) return;
    const rolls = !talking && room.isRolling();
    const go = () => {
      if (!following.current) return;
      if (!talking && room.isRolling()) return room.roll();
      // A conversation opens at its end. Only what is said now moves there before the eyes.
      // The list's own way to the end forgets the room left for the dock, and stops behind it.
      list.current?.getNativeScrollRef()?.scrollToEnd({ animated: talking });
    };
    go();
    // Asked while it still grows, the list may stop where the end was.
    clearTimeout(settling.current);
    settling.current = setTimeout(go, rolls ? ROLL_MS : NEAR_MS);
  };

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
                contentContainerStyle={[styles.content, { paddingBottom: room.paddingBottom }]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                onContentSizeChange={(_width, height) => {
                  room.measureContent(height);
                  follow();
                }}
                onLayout={({ nativeEvent }) => {
                  room.measureList(nativeEvent.layout.height);
                  follow();
                }}
                onScroll={({ nativeEvent }) => {
                  // The list also moves by itself as it grows: only a hand leaves the end.
                  if (isAtEnd(nativeEvent)) following.current = true;
                  else if (pushed.current) following.current = false;
                }}
                onScrollBeginDrag={() => {
                  following.current = false;
                  pushed.current = true;
                }}
                onScrollEndDrag={({ nativeEvent }) => {
                  pushed.current = false;
                  // Pulled where it could go no further, it did not move, and nothing else says it is there.
                  if (isAtEnd(nativeEvent)) following.current = true;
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
                  waiting.length > 0 || job ? (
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
                      {job && waiting.length === 0 ? <JobProgress job={job} /> : null}
                    </View>
                  ) : undefined
                }
              />
            </KeyboardAvoidingView>
          </Finding>
        </View>
        <ChatDock
          conversationId={conversationId}
          agentId={state === "ready" ? conversation?.agent.id : undefined}
          answering={Boolean(answer)}
          question={question}
          mood={mood}
          aim={aim}
          direct={direct}
          editing={editing}
          onEditing={setEditing}
          onSent={toEnd}
        />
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
