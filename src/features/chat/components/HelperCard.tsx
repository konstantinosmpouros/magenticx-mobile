/**
 * Work handed to another agent, without a frame of its own: Orbi, whose face says how it goes, its
 * name with the time, and one line with what it does now, or how it came out.
 */
import { use } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import {
  buildTaskCardTree,
  canStopTask,
  formatWorkedDuration,
  latestStepTitle,
  subagentRunStatus,
  taskDisplayStatus,
  taskSubagentStatus,
  toTitleCase,
  type CompanionState,
  type RunTimeline,
  type SubagentBlock,
  type SubagentRunStatus,
} from "@/core";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { FadingLine } from "@/shared/ui/FadingLine";
import { Icon } from "@/shared/ui/Icon";
import { Pet } from "@/shared/ui/pet";
import { Txt } from "@/shared/ui/Txt";
import { useTasks } from "@/shared/workspace";

import { useClock } from "../hooks/useClock";
import { ServerNames } from "../hooks/useServers";
import { useStopTask } from "../hooks/useStopTask";
import { usePlace } from "../look";
import type { ServerOf } from "../steps";
import { Typing } from "./Typing";

/** Orbi's box. Its body is 70% of it. */
const ORBI = 48;
const STOP = 30;

/** How Orbi looks for each state of the one it stands for. */
const MOOD: Record<SubagentRunStatus, CompanionState> = {
  pending: "thinking",
  running: "thinking",
  awaiting_approval: "surprised",
  waiting_children: "idle",
  waiting_parent: "idle",
  stopping: "idle",
  done: "happy",
  failed: "sad",
  cancelled: "sleeping",
};
const OVER: (SubagentRunStatus | null)[] = ["done", "failed", "cancelled"];

/** What it does now. */
type Doing = { text: string; writing: boolean };

/** `web_researcher` as a person would write it. */
export const titled = (name: string): string => toTitleCase(name) ?? name;

/** As the sub-agent is called, wherever its name is needed. */
export const helperName = ({ label, type }: Pick<SubagentBlock, "label" | "type">): string =>
  titled(label || type || "sub-agent");

type HelperProps = {
  name: string;
  about?: string;
  /** Nothing: it was only just handed on. */
  status: SubagentRunStatus | null;
  doing?: Doing | null;
  /** How long it has worked, or did. */
  time?: string | null;
  onPress: () => void;
  /** Nothing: it cannot be stopped from here. */
  onStop?: () => void;
};

function Helper({ name, about, status, doing, time, onPress, onStop }: HelperProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const works = status === "running";
  const writing = works && Boolean(doing?.writing);
  const now = works ? (doing?.text ?? about) : status ? null : about;
  const line = now || t(`helper.${status ?? "pending"}`);
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[name, line, time].filter(Boolean).join(", ")}
        accessibilityState={{ busy: !OVER.includes(status) }}
        onPress={onPress}
        style={({ pressed }) => [styles.card, { opacity: pressed ? 0.5 : 1 }]}
      >
        <View style={styles.orbi}>
          <Pet
            size={ORBI}
            state={writing ? "speaking" : status ? MOOD[status] : "idle"}
            held={OVER.includes(status)}
            small
          />
        </View>
        <View style={styles.words}>
          <View style={styles.line}>
            <Txt variant="label" numberOfLines={1} style={styles.name}>
              {name}
            </Txt>
            {time ? (
              <Txt variant="small" color="muted" numberOfLines={1}>
                {time}
              </Txt>
            ) : null}
          </View>
          <View style={styles.line}>
            <FadingLine pieces={line} color={status === "awaiting_approval" ? "ink" : "muted"} />
            {writing ? <Typing /> : null}
          </View>
        </View>
      </Pressable>
      {onStop ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("helper.stop", { name })}
          hitSlop={7}
          onPress={onStop}
          style={({ pressed }) => [
            styles.stop,
            { backgroundColor: colors.soft, opacity: pressed ? 0.5 : 1 },
          ]}
        >
          <Icon name="stop" size={13} color={colors.ink} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** What one inside the answer does: its last step, or that it writes. */
function lastOf({ blocks }: SubagentBlock, typing: string, serverOf: ServerOf): Doing | null {
  const last = blocks.findLast((block) => block.kind === "thinking" || block.text.trim() !== "");
  if (last?.kind === "content") return { text: typing, writing: true };
  const text = last && latestStepTitle(last.items, serverOf);
  return text ? { text, writing: false } : null;
}

type HelperCardProps = { block: SubagentBlock; timeline: RunTimeline; running: boolean };

export function HelperCard({ block, timeline, running }: HelperCardProps) {
  const { t } = useTranslation();
  const { messageId, look } = usePlace();
  const serverOf = use(ServerNames);
  const status = subagentRunStatus(block, timeline, running);
  if (!status) return null;
  const { startedAt, endedAt } = block;
  return (
    <Helper
      name={helperName(block)}
      about={block.description}
      status={status}
      doing={lastOf(block, t("subagentCard.typing", { ns: "chat" }), serverOf)}
      time={
        OVER.includes(status) && startedAt !== undefined && endedAt !== undefined
          ? formatWorkedDuration(endedAt - startedAt)
          : null
      }
      onPress={() => look({ kind: "helper", messageId, id: block.taskId })}
    />
  );
}

/** The same, for work that goes on in the background. What is known of it comes from the conversation's tasks. */
export function TaskCard({
  taskId,
  name,
  about,
}: {
  taskId: string;
  name: string;
  about?: string;
}) {
  const { conversationId, look } = usePlace();
  const serverOf = use(ServerNames);
  const tree = useTasks((tasks) => tasks.trees[conversationId]);
  const task = tree?.tasks[taskId];
  const status = tree ? taskDisplayStatus(tree, taskId) : null;
  const stands = status ? taskSubagentStatus(status) : null;
  const now = useClock(stands !== null && !OVER.includes(stands));
  const stop = useStopTask(conversationId, taskId);
  const cards = tree && task ? buildTaskCardTree(tree, [task], now, serverOf) : null;
  const card = cards?.itemOf(cards.roots[0]);
  return (
    <Helper
      // One that goes on with its work comes without its name.
      name={titled(task?.name || name)}
      about={about || task?.description}
      status={stands}
      doing={card?.doing}
      time={card?.elapsedLabel}
      onPress={() => look({ kind: "task", id: taskId })}
      onStop={canStopTask(status) ? stop : undefined}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  card: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  // Its body stands where the text begins: the rest of its box is room to move.
  orbi: { marginLeft: -0.15 * ORBI, marginVertical: -4 },
  words: { flex: 1, gap: 1 },
  line: { flexDirection: "row", alignItems: "center" },
  name: { flexShrink: 1, marginRight: spacing.sm },
  stop: {
    width: STOP,
    height: STOP,
    borderRadius: radius.mark + 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
