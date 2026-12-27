/**
 * What the dock shows in a conversation: its composer. It draws nothing itself. It is apart
 * from the screen because the screen is drawn again with every word of an answer, and the
 * dock only when something in it changes.
 */
import { useRouter } from "expo-router";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { CompanionState } from "@/core";
import { useDraftFiles, type PickedFile } from "@/shared/attachments";
import { SIDE, useDraftCommand, type useAim } from "@/shared/commands";
import { needsAccount } from "@/shared/demo";
import { giveBack, useDock } from "@/shared/ui/dock";
import { useCopy } from "@/shared/ui/markdown";
import { toast } from "@/shared/ui/toast";
import {
  contextOf,
  MOST_WAITING,
  useQueue,
  useWorkspace,
  type Conversation,
  type QuestionRequest,
  type UserMessage,
  type WaitingWords as Words,
} from "@/shared/workspace";

import { ago } from "../ago";
import { useRecap } from "../hooks/useRecap";
import { useSideQuestion } from "../hooks/useSideQuestion";
import { NoteCard, useNoteHeight } from "./NoteCard";
import { waitingHeight, WaitingWords } from "./WaitingWords";

const NO_WORDS: Words[] = [];
/** Between a card and the words that wait under it. */
const BETWEEN = 8;

/** The last message on the screen that the platform knows. One on its way is not there yet. */
function leafOf(conversation: Conversation | undefined) {
  if (conversation?.state !== "ready") return;
  const { messages, tree } = conversation;
  for (let at = messages.length - 1; at >= 0; at -= 1) {
    const known = tree.find(({ id }) => id === messages[at].id);
    if (known) return known;
  }
}

type ChatDockProps = Pick<ReturnType<typeof useAim>, "aim" | "direct"> & {
  conversationId: string;
  /** Who it is with. Nothing until the conversation is here: then there is nothing to write yet. */
  agentId: string | undefined;
  /** An answer is being written. */
  answering: boolean;
  /** The question the bar answers, in the person's own words. */
  question: QuestionRequest | undefined;
  mood: CompanionState;
  editing: UserMessage | null;
  onEditing: (message: UserMessage | null) => void;
  /** Something was said: the end of the conversation is the place to be. */
  onSent: () => void;
};

export const ChatDock = memo(function ChatDock({
  conversationId,
  agentId,
  answering,
  question,
  mood,
  aim,
  direct,
  editing,
  onEditing,
  onSent,
}: ChatDockProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const stop = useWorkspace((work) => work.stop);
  const sendTo = useWorkspace((work) => work.send);
  const edit = useWorkspace((work) => work.edit);
  const choose = useWorkspace((work) => work.choose);
  const reply = useWorkspace((work) => work.answer);
  /** Whole percents, so that the dock is not drawn again for less. */
  const full = useWorkspace((work) => {
    const { percent } = contextOf(work.conversations[conversationId]) ?? {};
    return percent === undefined ? null : Math.round(percent);
  });
  const queued = useQueue(({ queues }) => queues[conversationId] ?? NO_WORDS);

  const leaf = useWorkspace((work) => leafOf(work.conversations[conversationId])?.id);
  const leftAt = useWorkspace((work) => {
    const known = leafOf(work.conversations[conversationId]);
    return (known?.completedAt ?? known?.created_at)?.getTime() ?? 0;
  });
  const hidden = useWorkspace((work) => Boolean(work.conversations[conversationId]?.private));
  const { side, ask, close: closeSide } = useSideQuestion(conversationId, leaf);
  const { recap, close: closeRecap } = useRecap({
    ...{ conversationId, leaf, leftAt },
    quiet: answering || hidden,
    replaced: side !== null,
  });
  const [noteHeight, setNeeded] = useNoteHeight();
  const copy = useCopy();

  /** False when it has to stay where it is written. */
  const send = (text: string, files: PickedFile[]) => {
    if (needsAccount()) return false;
    if (editing) {
      onEditing(null);
      edit(conversationId, editing.id, text);
    } else {
      const { text: words, ...manner } = direct(text);
      if (manner.command === SIDE) {
        // It is not a message: nothing waits for it, and the conversation stays where it is.
        if (!words || files.length > 0) {
          toast(t(words ? "chat.side.wordsOnly" : "commands.ask.side"));
          return false;
        }
        void ask(words);
        return true;
      }
      if (answering && files.length > 0) {
        useDraftFiles.getState().say("busy");
        return false;
      }
      if (answering && queued.length >= MOST_WAITING) {
        toast(t("queue.full", { count: MOST_WAITING }));
        return false;
      }
      if (!sendTo(conversationId, words, files, manner)) return false;
    }
    onSent();
    return true;
  };
  const takeBack = ({ text, command }: Words) => {
    if (command) useDraftCommand.setState({ chosen: { name: command, alone: !text } });
    giveBack(text);
  };
  const talk = () => {
    // Voice goes on with whoever this conversation is with.
    if (agentId !== undefined) choose(agentId);
    router.push(`/voice?conversation=${encodeURIComponent(conversationId)}`);
  };
  const { answer, problem } = side ?? {};
  const note = side ? (
    <NoteCard
      key="side"
      title={side.question}
      text={answer}
      line={
        problem
          ? t(
              problem === "offline" || problem === "provider"
                ? `chat.problem.${problem}`
                : problem === "limit"
                  ? "chat.side.limit"
                  : "chat.side.failed",
            )
          : answer === undefined
            ? t("chat.side.answering")
            : undefined
      }
      closeLabel={t("chat.side.close")}
      onClose={closeSide}
      onCopy={answer === undefined ? undefined : () => copy(answer)}
      onAgain={problem ? () => void ask(side.question) : undefined}
      onNeeds={setNeeded}
    />
  ) : recap ? (
    <NoteCard
      key="recap"
      title={`${t("chat.recap.title")} · ${ago(recap.leftAt, t)}`}
      text={recap.text}
      closeLabel={t("chat.recap.close")}
      onClose={closeRecap}
      onNeeds={setNeeded}
    />
  ) : null;
  const waits = queued.length > 0 ? waitingHeight(queued) : 0;
  const asking = side !== null && answer === undefined && !problem;
  useDock({
    shape: "composer",
    composer:
      agentId === undefined
        ? undefined
        : {
            placeholder: question
              ? t("question.own")
              : editing
                ? t("actions.edit")
                : (aim?.placeholder ?? t("chat.message")),
            aim: question ? undefined : (aim ?? undefined),
            wordsOnly: Boolean(question),
            onSend: question ? (text) => void reply(question.id, { selected: [], text }) : send,
            onStop: answering && !question ? () => stop(conversationId) : undefined,
            onTalk: talk,
            gauge:
              full === null
                ? undefined
                : {
                    ...{ share: full / 100, conversationId },
                    label: t("context.open", { percent: full }),
                  },
            editing: editing
              ? { id: editing.id, text: editing.text, onCancel: () => onEditing(null) }
              : undefined,
          },
    pet: { state: asking && !answering ? "thinking" : mood, label: t("voice.talk"), onPress: talk },
    above:
      note || waits > 0
        ? {
            height: (note ? noteHeight : 0) + (note && waits > 0 ? BETWEEN : 0) + waits,
            content: (
              <View style={styles.above}>
                {note ? <View style={{ height: noteHeight }}>{note}</View> : null}
                {waits > 0 ? (
                  <View style={{ height: waits }}>
                    <WaitingWords
                      conversationId={conversationId}
                      words={queued}
                      onBack={takeBack}
                      onNow={answering ? () => stop(conversationId) : undefined}
                    />
                  </View>
                ) : null}
              </View>
            ),
          }
        : undefined,
  });
  return null;
});

const styles = StyleSheet.create({ above: { flex: 1, gap: BETWEEN } });
