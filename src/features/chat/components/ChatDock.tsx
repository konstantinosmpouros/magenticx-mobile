/**
 * What the dock shows in a conversation: its composer. It draws nothing itself. It is apart
 * from the screen because the screen is drawn again with every word of an answer, and the
 * dock only when something in it changes.
 */
import { useRouter } from "expo-router";
import { memo } from "react";
import { useTranslation } from "react-i18next";

import type { CompanionState } from "@/core";
import { useDraftFiles, type PickedFile } from "@/shared/attachments";
import { useDraftCommand, type useAim } from "@/shared/commands";
import { needsAccount } from "@/shared/demo";
import { giveBack, useDock } from "@/shared/ui/dock";
import { toast } from "@/shared/ui/toast";
import {
  contextOf,
  MOST_WAITING,
  useQueue,
  useWorkspace,
  type QuestionRequest,
  type UserMessage,
  type WaitingWords as Words,
} from "@/shared/workspace";

import { waitingHeight, WaitingWords } from "./WaitingWords";

const NO_WORDS: Words[] = [];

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

  /** False when it has to stay where it is written. */
  const send = (text: string, files: PickedFile[]) => {
    if (needsAccount()) return false;
    if (editing) {
      onEditing(null);
      edit(conversationId, editing.id, text);
    } else {
      if (answering && files.length > 0) {
        useDraftFiles.getState().say("busy");
        return false;
      }
      if (answering && queued.length >= MOST_WAITING) {
        toast(t("queue.full", { count: MOST_WAITING }));
        return false;
      }
      const { text: words, ...manner } = direct(text);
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
    pet: { state: mood, label: t("voice.talk"), onPress: talk },
    above:
      queued.length > 0
        ? {
            height: waitingHeight(queued),
            content: (
              <WaitingWords
                conversationId={conversationId}
                words={queued}
                onBack={takeBack}
                onNow={answering ? () => stop(conversationId) : undefined}
              />
            ),
          }
        : undefined,
  });
  return null;
});
