/**
 * A conversation the agent began beside this one: its title and where it stands now, on one line
 * that opens it. It goes on after the answer ends, so the line stays in view.
 */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { parseStartedConversation, type TaskNotice, type TimelineToolExecution } from "@/core";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { FadingLine } from "@/shared/ui/FadingLine";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { useOpen } from "@/shared/ui/manage";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

import { Breathing } from "./Breathing";

const MARK = 20;

type Stand = "working" | "waiting" | "finished";

/** Where it stands. Nothing when the list does not have it: put away, or deleted. */
function useStand(id: string): Stand | null {
  return useWorkspace(({ recent, waiting }) => {
    if (waiting.some((item) => item.conversationId === id)) return "waiting";
    const row = recent.find((item) => item.id === id);
    return row ? (row.running ? "working" : "finished") : null;
  });
}

/** Where the agent began it. */
export function StartedRow({ tool }: { tool: TimelineToolExecution }) {
  const { t } = useTranslation("chat");
  const started = parseStartedConversation(tool.result);
  const id = started?.id ?? "";
  const stand = useStand(id);
  if (!started) return null;
  return (
    <Row
      icon="commentAdd"
      what={t("conversationTools.start")}
      id={id}
      title={started.title}
      how={stand ? t(`conversationTools.status.${stand}`) : undefined}
      live={stand === "working"}
      loud={stand === "waiting"}
    />
  );
}

/** What it came to, over the answer the agent went on with. */
export function EndedRow({ id, notice }: { id: string; notice: TaskNotice }) {
  const { t } = useTranslation();
  const { status, name } = notice;
  const [icon, how]: [IconName, string] =
    status === "error"
      ? ["failed", t("helper.failed")]
      : status === "cancelled"
        ? ["stopped", t("helper.cancelled")]
        : ["check", t("conversationTools.status.finished", { ns: "chat" })];
  return <Row icon={icon} id={id} title={name} how={how} />;
}

type RowProps = {
  icon: IconName;
  /** Said by a screen reader before the title. The icon says it to the eye. */
  what?: string;
  id: string;
  /** The one it began with. The list may have a newer one. */
  title: string;
  how?: string;
  live?: boolean;
  /** It is the person's turn. */
  loud?: boolean;
};

function Row({ icon, what, id, title, how, live = false, loud = false }: RowProps) {
  const { colors } = useTheme();
  const open = useOpen();
  const now = useWorkspace(({ recent }) => recent.find((item) => item.id === id)?.title) || title;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[what, now, how].filter(Boolean).join(", ")}
      hitSlop={{ top: 12, bottom: 12 }}
      onPress={() => open(id)}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.5 : 1 }]}
    >
      <View style={styles.mark}>
        <Icon name={icon} size={17} color={colors.muted} />
      </View>
      <View style={styles.title}>
        <FadingLine pieces={[{ text: now, strong: true }]} />
      </View>
      {how ? (
        <Txt variant="small" color={loud ? "ink" : "muted"} numberOfLines={1}>
          {how}
        </Txt>
      ) : null}
      {live ? (
        <Breathing style={[styles.dot, { backgroundColor: colors.ink }]} />
      ) : (
        <Icon name="next" size={16} color={colors.muted} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  mark: {
    width: MARK,
    height: MARK,
    marginRight: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  // Its words end where they end; only a long title gives way.
  title: { flexShrink: 1 },
  dot: { width: 7, height: 7, borderRadius: 4, marginHorizontal: 5 },
});
