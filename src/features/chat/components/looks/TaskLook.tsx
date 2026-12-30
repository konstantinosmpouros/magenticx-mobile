/** Work in the background, live while it is looked at. It can be stopped here. */
import { useIsFocused, useRouter } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet } from "react-native";

import {
  canStopTask,
  isTaskSettled,
  taskChildrenIndex,
  taskDisplayStatus,
  taskElapsedLabel,
  taskSubagentStatus,
} from "@/core";
import { useTheme } from "@/shared/theme/useTheme";
import { TOUCH } from "@/shared/theme/tokens";
import { Txt } from "@/shared/ui/Txt";
import { ApprovalCard, QuestionCard } from "@/shared/ui/waiting";
import { useTasks, useWorkspace, viewTask } from "@/shared/workspace";

import { drawnBlocks } from "../../answer";
import { useStopTask } from "../../hooks/useStopTask";
import { AnswerText, StoryBlocks } from "../AnswerBlocks";
import { Asked } from "../Asked";
import { TaskCard } from "../HelperCard";
import { Parts } from "./Part";

type TaskLookProps = {
  conversationId: string;
  taskId: string;
  /** What it asks for is answered outside this panel. */
  onLeave: () => void;
};

export function TaskLook({ conversationId, taskId, onLeave }: TaskLookProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const focused = useIsFocused();
  const tree = useTasks((tasks) => tasks.trees[conversationId]);
  const asks = useWorkspace((work) => work.waiting).filter(({ runId }) => runId === taskId);
  useEffect(() => {
    if (focused) return viewTask(conversationId, taskId);
  }, [focused, conversationId, taskId]);

  const stop = useStopTask(conversationId, taskId);
  const task = tree?.tasks[taskId];
  if (!tree || !task) return <Txt color="muted">{t("load.loading")}</Txt>;
  const status = taskDisplayStatus(tree, taskId);
  const settled = isTaskSettled(task.status);
  const timeline = tree.nodes[taskId]?.timeline;
  const took = settled ? taskElapsedLabel(task, 0) : null;
  const says = timeline?.blocks.some((block) => block.kind === "content" && block.text.trim());
  const left = task.resultPreview ?? task.error;
  const known = new Set(
    timeline?.blocks.flatMap((block) => (block.kind === "task_ref" ? [block.taskId] : [])),
  );
  const inside = (taskChildrenIndex(tree).get(taskId) ?? []).filter(
    (one) => !known.has(one.taskId),
  );
  return (
    <Parts>
      {status ? (
        <Txt color="muted" accessibilityLiveRegion="polite">
          {[t(`helper.${taskSubagentStatus(status)}`), took].filter(Boolean).join(", ")}
        </Txt>
      ) : null}
      {asks.map((item) =>
        item.kind === "approval" ? (
          <ApprovalCard
            key={item.id}
            request={item}
            onPress={() => {
              onLeave();
              router.push(`/approvals/${encodeURIComponent(item.id)}`);
            }}
          />
        ) : (
          <QuestionCard key={item.id} request={item} onOpen={onLeave} />
        ),
      )}
      {task.description ? <Asked text={task.description} /> : null}
      {timeline ? (
        <StoryBlocks
          blocks={drawnBlocks(timeline, !settled)}
          timeline={timeline}
          running={!settled}
        />
      ) : null}
      {inside.map((one) => (
        <TaskCard key={one.taskId} {...one} about={one.description} />
      ))}
      {!says && left ? <AnswerText text={left} /> : null}
      {canStopTask(status) ? (
        <Pressable
          accessibilityRole="button"
          onPress={stop}
          style={({ pressed }) => [
            styles.stop,
            { borderColor: colors.ink, opacity: pressed ? 0.5 : 1 },
          ]}
        >
          <Txt variant="label">{t("chat.stop")}</Txt>
        </Pressable>
      ) : null}
    </Parts>
  );
}

const styles = StyleSheet.create({
  stop: {
    alignSelf: "flex-start",
    minHeight: TOUCH + 2,
    justifyContent: "center",
    paddingHorizontal: 18,
    borderRadius: 23,
    borderWidth: 1.5,
  },
});
