/** One message: the person's in a bubble, the agent's as a page of blocks. */
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { AttachmentOut } from "@/core";
import { spacing } from "@/shared/theme/tokens";
import { Txt } from "@/shared/ui/Txt";
import type { AgentMessage, ChatMessage, UserMessage } from "@/shared/workspace";

import { noteOf } from "../answer";
import { AnswerPlace, type Look } from "../look";
import { AnswerActions } from "./AnswerActions";
import { AnswerBlocks } from "./AnswerBlocks";
import { MyMessage } from "./MyMessage";
import { SourcesLine } from "./SourcesLine";

const NONE: AttachmentOut[] = [];

type RowProps = {
  message: ChatMessage;
  conversationId: string;
  /** Nothing more of the same answer follows. */
  ends: boolean;
  /** The first message of the same answer. */
  first?: ChatMessage;
  onEdit: (message: UserMessage) => void;
  onLook: (look: Look) => void;
};

function Answer({
  message,
  conversationId,
  ends,
  first,
  onLook: look,
}: Omit<RowProps, "message" | "onEdit"> & { message: AgentMessage }) {
  const { t } = useTranslation();
  const { id: messageId, timeline, running, made = NONE, compacted } = message;
  const note = noteOf(message);
  return (
    <AnswerPlace value={{ conversationId, messageId, made, look }}>
      <View style={styles.answer}>
        <AnswerBlocks timeline={timeline} running={running} />
        {note ? (
          <Txt variant="small" color="muted" accessibilityLiveRegion="polite">
            {"key" in note ? t(`chat.${note.key}`) : t("chat.expired", { count: note.minutes })}
          </Txt>
        ) : null}
        {running ? null : ends ? (
          <AnswerActions
            message={message}
            first={first?.role === "assistant" ? first : message}
            conversationId={conversationId}
          />
        ) : (
          <SourcesLine message={message} />
        )}
        {compacted ? (
          <Txt variant="small" color="muted" accessibilityLiveRegion="polite">
            {t("chat.compacted")}
          </Txt>
        ) : null}
      </View>
    </AnswerPlace>
  );
}

export const MessageRow = memo(function MessageRow({ message, onEdit, ...rest }: RowProps) {
  return message.role === "user" ? (
    <MyMessage message={message} conversationId={rest.conversationId} onEdit={onEdit} />
  ) : (
    <Answer message={message} {...rest} />
  );
});

const styles = StyleSheet.create({ answer: { gap: spacing.md } });
