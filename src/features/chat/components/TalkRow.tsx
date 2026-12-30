/**
 * What agents say to each other while they work: a message received, a message sent, a report at the
 * end, or a look into what another one did. One line that opens where it stands. The name in it leads to that agent.
 */
import { use, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import {
  asToolArgs,
  isSubagentCheck,
  mcpToolTitle,
  MESSAGE_AGENT_TOOL,
  PARENT_AGENT,
  parseSessionLook,
  parseToolArgs,
  partialToolArgs,
  toolIconFor,
  toolTitle,
  withoutMarks,
  type AgentMessageBlock,
  type SessionLook,
  type TaskNotice,
  type TimelineToolExecution,
} from "@/core";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { FadingLine, type Piece } from "@/shared/ui/FadingLine";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { DrawSource, Markdown } from "@/shared/ui/markdown";
import { useTasks } from "@/shared/workspace";

import { withoutMarks as withoutSources } from "../answer";
import { ServerNames } from "../hooks/useServers";
import { Sources } from "../hooks/useSources";
import { usePlace } from "../look";
import { cited } from "../sources";
import { drawn } from "../steps";
import { Drop } from "./Drop";
import { titled } from "./HelperCard";
import { Fold, isLong } from "./results/bits";
import { sourceChip } from "./SourceChip";
import { StepMark } from "./StepMark";

const MARK = 20;
/** More of a closed message than any phone has room for. */
const PREVIEW = 160;

const ENDED: Record<"success" | "error" | "cancelled", IconName> = {
  success: "arrowIn",
  error: "failed",
  cancelled: "stopped",
};

/** Without a name: the agent the person talks to, or one that is not known here. */
type Other = { name?: string; main?: boolean; id?: string };

/** Who the agents of this conversation are to each other. */
function useAgents() {
  const { conversationId, owner } = usePlace();
  const tasks = useTasks(({ trees }) => trees[conversationId]?.tasks);
  const known = (id?: string | null): Other => {
    const task = id ? tasks?.[id] : undefined;
    return task ? { name: titled(task.name), id: task.taskId } : {};
  };
  const above = owner ? tasks?.[owner]?.parentTaskId : null;
  return {
    known,
    /** The one that started the agent whose work this is. */
    parent: above ? known(above) : ({ main: true } satisfies Other),
  };
}

type RowProps = {
  icon: IconName;
  /** Its words, with the agent's name between `<who>` and `</who>`. */
  words: string;
  who: Other;
  /** What the line goes on with, while it is closed. */
  more?: string;
  /** What it opens to. */
  children?: ReactNode;
};

function Row({ icon, words, who, more, children }: RowProps) {
  const { colors } = useTheme();
  const { look } = usePlace();
  const [open, setOpen] = useState(false);
  /** Drawn only once it was asked for. */
  const [seen, setSeen] = useState(false);
  const [before, name, after] = words.split(/<\/?who>/);
  const { id } = who;
  const visit = id ? () => look({ kind: "task", id }) : undefined;
  const pieces: Piece[] = [
    { text: before },
    { text: name, strong: true, onPress: visit },
    { text: after },
  ];
  if (more && !open) pieces.push({ text: ` · ${more}` });
  return (
    <Pressable
      accessibilityRole={children ? "button" : undefined}
      accessibilityLabel={[`${before}${name}${after}`, more].filter(Boolean).join(", ")}
      accessibilityState={children ? { expanded: open } : undefined}
      // A name inside a line cannot be reached by a screen reader.
      accessibilityActions={visit ? [{ name: "visit", label: name }] : undefined}
      onAccessibilityAction={visit}
      disabled={!children && !visit}
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={() => {
        setSeen(true);
        setOpen(!open);
      }}
      style={({ pressed }) => [styles.row, { opacity: pressed && children ? 0.5 : 1 }]}
    >
      <View style={styles.mark}>
        <Icon name={icon} size={17} color={colors.muted} />
      </View>
      <View style={styles.side}>
        <View style={styles.head}>
          <View style={styles.words}>
            <FadingLine pieces={pieces} />
          </View>
          {children ? (
            <View style={open ? styles.turned : undefined}>
              <Icon name="chevron" size={16} color={colors.muted} />
            </View>
          ) : null}
        </View>
        {children ? (
          <Drop open={open}>{seen ? <View style={styles.inside}>{children}</View> : null}</Drop>
        ) : null}
      </View>
    </Pressable>
  );
}

type MessageProps = { as: "from" | "to" | "report"; who: Other; text: string };

function Message({ as, who, text }: MessageProps) {
  const { t } = useTranslation();
  const registry = use(Sources);
  const how = who.name ? "named" : who.main ? "main" : "any";
  return (
    <Row
      icon={as === "to" ? "arrowOut" : "arrowIn"}
      words={t(as === "report" ? "talk.settled.success" : `talk.${as}.${how}`, { name: who.name })}
      who={who}
      more={withoutMarks(withoutSources(text)).trim().slice(0, PREVIEW)}
    >
      <Fold long={isLong(text)}>
        <DrawSource value={sourceChip}>
          <Markdown text={cited(text, registry)} small />
        </DrawSource>
      </Fold>
    </Row>
  );
}

/** A message this agent read: from one it started, or from the one that started it. */
export function Received({
  sender,
  taskId,
  name,
  text,
}: Pick<AgentMessageBlock, "sender" | "text"> &
  Partial<Pick<AgentMessageBlock, "taskId" | "name">>) {
  const { known, parent } = useAgents();
  const who = sender === "parent" ? parent : { name: titled(name ?? ""), ...known(taskId) };
  return <Message as="from" who={who} text={text} />;
}

/**
 * One came to its end: its report, or that it failed or was stopped. A report nobody brought along
 * (from before they were kept) is what its task says of it, or the line alone.
 */
export function Report({
  taskId,
  name,
  status,
  text,
}: Pick<TaskNotice, "taskId" | "name" | "status" | "text">) {
  const { t } = useTranslation();
  const { conversationId } = usePlace();
  const task = useTasks(({ trees }) => trees[conversationId]?.tasks[taskId]);
  const who: Other = { name: titled(name), id: task?.taskId };
  const how = status === "error" || status === "cancelled" ? status : "success";
  const report = how === "success" ? (text ?? task?.resultPreview) : null;
  if (report) return <Message as="report" who={who} text={report} />;
  return <Row icon={ENDED[how]} words={t(`talk.settled.${how}`, who)} who={who} />;
}

/** A message this agent sent, or its look into another one's work. */
export function Talk({ tool }: { tool: TimelineToolExecution }) {
  const { known, parent } = useAgents();
  const args = asToolArgs(parseToolArgs(tool.argsText));
  const word = (key: string) => (typeof args?.[key] === "string" ? args[key].trim() : "");
  if (isSubagentCheck(tool.name))
    return <Session who={known(word("task_id"))} seen={parseSessionLook(tool.result)} />;
  const to = word("to");
  // One that started none of its own can leave it out: it only has its parent to write to.
  return (
    <Message as="to" who={!to || to === PARENT_AGENT ? parent : known(to)} text={word("message")} />
  );
}

/** What another agent did, a line each. What it thought and said, and what its tools brought, stay with it. */
function Session({ who, seen: { actions } }: { who: Other; seen: SessionLook }) {
  const { t } = useTranslation();
  const did = actions.filter(({ kind }) => kind === "received" || kind === "tool");
  return (
    <Row
      icon="scan"
      words={t(`talk.looked.${who.name ? "named" : "any"}`, { name: who.name })}
      who={who}
      more={did.length ? t("talk.actions", { count: did.length }) : undefined}
    >
      {did.length ? (
        <View style={styles.did}>
          {did.map((action) => (
            <Did key={action.n} action={action} />
          ))}
        </View>
      ) : null}
    </Row>
  );
}

function Did({ action }: { action: SessionLook["actions"][number] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { kind, tool = "", text, failed } = action;
  const sent = tool === MESSAGE_AGENT_TOOL;
  /** A connector's tool: with the logo and the name of its service. */
  const theirs = use(ServerNames)(tool);
  // Long arguments come cut short, so they may not close.
  const args = kind === "tool" && !sent ? partialToolArgs(text).values : null;
  const icon: IconName =
    kind === "received"
      ? "arrowIn"
      : sent
        ? "arrowOut"
        : failed
          ? "failed"
          : theirs
            ? "mcp"
            : (drawn(toolIconFor(tool, args)) ?? "tool");
  const what =
    kind === "received"
      ? t("talk.received")
      : sent
        ? t("talk.sent")
        : theirs
          ? mcpToolTitle(theirs.tool, theirs.serverName)
          : toolTitle(tool, args);
  return (
    <View style={styles.head}>
      <StepMark
        step={{ icon, site: theirs?.site ?? undefined }}
        color={failed ? colors.ink : colors.muted}
        size={16}
      />
      <FadingLine pieces={failed ? `${what}, ${t("helper.failed")}` : what} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.md },
  mark: { width: MARK, height: MARK, alignItems: "center", justifyContent: "center" },
  side: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: 6 },
  words: { flex: 1 },
  turned: { transform: [{ rotate: "180deg" }] },
  inside: { paddingTop: spacing.sm },
  did: { gap: 6 },
});
