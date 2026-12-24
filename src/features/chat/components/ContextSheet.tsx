/** How full the agent's context window is in this conversation, what fills it, and the way to make room. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { formatCompactTokens, MANUAL_COMPACTION_MIN_PERCENT, type RunContextUsage } from "@/core";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/ui/Button";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";
import {
  canUndo,
  compact,
  contextOf,
  notNow,
  undoCompact,
  useCompacting,
  useWorkspace,
  type Conversation,
} from "@/shared/workspace";

import { groupsOf, percent, type GroupName } from "../fullness";

/** One ink in three strengths. */
const STRENGTH: Record<GroupName, number> = { system: 0.3, tools: 0.6, messages: 1 };

export function ContextSheet() {
  const { t } = useTranslation();
  const { sheet, about, closeSheet } = usePanels();
  const open = sheet === "context";
  const conversation = useWorkspace((work) => {
    const id = about?.conversationId;
    return id ? work.conversations[work.renamed[id] ?? id] : undefined;
  });
  const context = contextOf(conversation);
  return (
    <Sheet open={open} title={t("context.title")} onClose={closeSheet}>
      {conversation && context ? <Fullness {...{ conversation, context }} /> : null}
    </Sheet>
  );
}

type FullnessProps = { conversation: Conversation; context: RunContextUsage };

function Fullness({ conversation, context }: FullnessProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { id } = conversation;
  const compacting = useCompacting((now) => now.id === id);
  const [undoing, setUndoing] = useState(false);
  const { tokens, window, compactionPercent: limit } = context;
  const groups = groupsOf(context);
  const share = window ? tokens / window : null;
  const used = formatCompactTokens(tokens);
  const reason = notNow(conversation, context);
  const done = canUndo(conversation);

  const say = (problem: string | undefined) =>
    toast(t(`manage.problem.${problem === "offline" ? "offline" : "failed"}`));
  const makeRoom = async () => {
    const outcome = await compact(id);
    if (outcome.done === undefined) say(outcome.problem);
    else toast(t(outcome.done ? "context.done" : "context.nothing"), outcome.done);
  };
  const takeBack = async () => {
    setUndoing(true);
    const { problem } = await undoCompact(id);
    setUndoing(false);
    if (problem) say(problem);
  };

  return (
    <View style={styles.page}>
      <View accessible style={styles.top}>
        {share === null ? null : <Txt variant="title">{percent(share, i18n.language)}</Txt>}
        <Txt variant="small" color="muted">
          {window
            ? t("context.usedOf", { used, window: formatCompactTokens(window) })
            : t("context.used", { used })}
        </Txt>
      </View>
      {share === null ? null : (
        <View style={styles.bar}>
          <View style={[styles.track, { backgroundColor: colors.soft }]}>
            {groups.length > 0 ? (
              groups.map(({ name, share: part }) => (
                <View
                  key={name}
                  style={[
                    styles.piece,
                    {
                      width: `${part * 100}%`,
                      backgroundColor: colors.ink,
                      opacity: STRENGTH[name],
                    },
                  ]}
                />
              ))
            ) : (
              <View style={{ width: `${share * 100}%`, backgroundColor: colors.ink }} />
            )}
          </View>
          {limit ? (
            <View
              style={[
                styles.limit,
                { left: `${Math.min(limit, 100)}%`, backgroundColor: colors.ink },
              ]}
            />
          ) : null}
        </View>
      )}
      {limit && share !== null ? (
        <Txt variant="small" color="muted">
          {t("context.limit", { percent: percent(limit / 100, i18n.language) })}
        </Txt>
      ) : null}
      {groups.map(({ name, share: whole, parts }) => (
        <View key={name} style={styles.group}>
          <View accessible style={styles.line}>
            <View
              style={[styles.swatch, { backgroundColor: colors.ink, opacity: STRENGTH[name] }]}
            />
            <Txt variant="label" style={styles.name}>
              {t(`context.groups.${name}`)}
            </Txt>
            <Txt variant="label">{percent(whole, i18n.language)}</Txt>
          </View>
          {parts.map((part) => (
            <View key={part.name} accessible style={[styles.line, styles.part]}>
              <Txt variant="small" color="muted" style={styles.name}>
                {t(`context.parts.${part.name}`)}
              </Txt>
              <Txt variant="small" color="muted">
                {percent(part.share, i18n.language)}
              </Txt>
            </View>
          ))}
        </View>
      ))}
      <Txt variant="small" color="muted" accessibilityLiveRegion="polite" style={styles.note}>
        {done
          ? t("context.after")
          : reason
            ? t(`context.not.${reason}`, {
                percent: percent(MANUAL_COMPACTION_MIN_PERCENT / 100, i18n.language),
              })
            : t("context.about")}
      </Txt>
      <View style={styles.row}>
        {done ? (
          <Button
            quiet
            label={t("context.undo")}
            disabled={undoing}
            onPress={() => void takeBack()}
          />
        ) : (
          <Button
            icon="shrink"
            label={t(compacting ? "chat.compacting" : "context.compact")}
            disabled={reason !== null || compacting}
            onPress={() => void makeRoom()}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 10 },
  top: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  bar: { justifyContent: "center", height: 26, marginTop: 6 },
  track: { flexDirection: "row", gap: 1, height: 12, borderRadius: 6, overflow: "hidden" },
  piece: { minWidth: 2 },
  limit: { position: "absolute", width: 2, height: 22, marginLeft: -1, borderRadius: 1 },
  group: { paddingTop: spacing.md },
  line: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 28 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  name: { flex: 1 },
  part: { paddingLeft: 20, minHeight: 24 },
  note: { paddingTop: spacing.lg },
  row: { flexDirection: "row", paddingTop: spacing.md },
});
