/** What somebody wrote elsewhere: a comment on a document, an earlier conversation, a sub-agent's answer. */
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import {
  formatDate,
  foundSources,
  parseCommentListing,
  parsePastChats,
  parseTaskCheck,
  parseTaskList,
  taskErrorWords,
  undoDoubleEscaping,
  type ConversationChange,
  type ListedConversation,
} from "@/core";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import type { IconName } from "@/shared/ui/Icon";
import { Markdown } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";

import { titled } from "../HelperCard";
import { StepMark } from "../StepMark";
import { Fold, isLong, Line, Lines, Quiet, Trouble } from "./bits";

/** Words, and over them the passage they are about. */
export function Comment({ about, text }: { about?: string; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.comment}>
      {about ? (
        <Txt variant="small" color="muted" numberOfLines={2}>
          {`«${about.replace(/\s+/g, " ")}»`}
        </Txt>
      ) : null}
      <View style={[styles.said, { borderLeftColor: colors.ink }]}>
        <Txt selectable>{text}</Txt>
      </View>
    </View>
  );
}

export const Comments = ({
  threads,
}: {
  threads: NonNullable<ReturnType<typeof parseCommentListing>>["threads"];
}) => (
  <View style={styles.comments}>
    {threads.map(({ quote, body }, index) => (
      <Comment key={index} about={quote} text={body} />
    ))}
  </View>
);

export function NotCommented({ why, about, text }: { why: string; about: string; text: string }) {
  const { t } = useTranslation();
  return (
    <>
      <Trouble title={t("steps.notCommented")} why={why} />
      <Comment about={about} text={text} />
    </>
  );
}

export function PastChats({ hits }: { hits: NonNullable<ReturnType<typeof parsePastChats>> }) {
  const { t } = useTranslation();
  return (
    <Lines>
      {hits.map(({ header, snippet }, index) => {
        const [chat, who = "", when = ""] = header.split(" · ");
        const day = /\d{4}-\d{2}-\d{2}/.exec(when)?.[0];
        const facts = [t(who.startsWith("User") ? "results.you" : "results.agent")];
        if (day) facts.push(formatDate(day));
        return <Line key={index} named title={chat} text={snippet} loud facts={facts} />;
      })}
    </Lines>
  );
}

/** The conversations an agent changed, and the ones it left alone, with the reason. */
export function ConversationsChanged({ done, skipped }: ConversationChange) {
  const { t } = useTranslation("chat");
  return (
    <>
      {done.length ? (
        <Lines>
          {done.map(({ id, title, was }) => (
            <Line key={id} named title={title} text={was} />
          ))}
        </Lines>
      ) : null}
      {skipped.length ? (
        <View>
          <Quiet>{t("conversationTools.skipped")}</Quiet>
          <Lines>
            {skipped.map(({ id, title, reason }) => (
              <Line key={id} title={title} text={reason} />
            ))}
          </Lines>
        </View>
      ) : null}
    </>
  );
}

export const ConversationList = ({ rows }: { rows: ListedConversation[] }) => (
  <Lines>
    {rows.map(({ id, title, lastUsed }) => (
      <Line key={id} title={title} end={lastUsed ? formatDate(lastUsed) : undefined} />
    ))}
  </Lines>
);

/** Where the agent looked for a tool, and how many each has. */
export function FoundTools({ sources }: { sources: ReturnType<typeof foundSources> }) {
  const { t } = useTranslation("chat");
  const { colors } = useTheme();
  return (
    <Lines>
      {sources.map(({ id, name, tools, origin }) => (
        <Line
          key={id}
          mark={
            <StepMark
              step={{ icon: origin ? "mcp" : "tool", site: origin?.site ?? undefined }}
              color={colors.muted}
            />
          }
          title={name}
          end={t("toolMeta.tools", { count: tools })}
        />
      ))}
    </Lines>
  );
}

type Check = NonNullable<ReturnType<typeof parseTaskCheck>>;
const STATUS_ICON: Partial<Record<Check["status"], IconName>> = {
  ...{ done: "check", failed: "failed", cancelled: "stopped", stopping: "stopped" },
};

export function TaskList({ tasks }: { tasks: NonNullable<ReturnType<typeof parseTaskList>> }) {
  const { t } = useTranslation();
  return (
    <Lines>
      {tasks.map(({ taskId, agent, status }) => (
        <Line
          key={taskId}
          named
          icon={STATUS_ICON[status] ?? "clock"}
          title={titled(agent)}
          text={t(`helper.${status}`)}
        />
      ))}
    </Lines>
  );
}

export function TaskAnswer({ status, error, answer = "" }: Check) {
  const { t } = useTranslation();
  const how = [t(`helper.${status}`), error && taskErrorWords(error)].filter(Boolean).join(", ");
  return (
    <>
      <Lines>
        <Line icon={STATUS_ICON[status] ?? "clock"} title={how} />
      </Lines>
      <Fold long={isLong(answer)}>
        <Markdown text={undoDoubleEscaping(answer)} />
      </Fold>
    </>
  );
}

const styles = StyleSheet.create({
  comments: { gap: 22 },
  comment: { gap: spacing.sm },
  said: { borderLeftWidth: 3, paddingLeft: 14 },
});
