/** How a research goes, or how it went: its questions, what it did, and what it left open. */
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import {
  exhaustedLabel,
  planProgressLabel,
  researchCardPhase,
  researchLiveLine,
  researchModeLabel,
  researchProgress,
  type ResearchBlock,
} from "@/core";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";
import type { AgentMessage } from "@/shared/workspace";

import { usePlace } from "../../look";
import { Breathing } from "../Breathing";
import { Progress } from "../Progress";
import { ResultCard } from "../ResultCard";
import { SourcesLine } from "../SourcesLine";
import { Log, Part, Parts } from "./Part";

export function ResearchLook({ block, message }: { block: ResearchBlock; message: AgentMessage }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { messageId, look } = usePlace();
  const { report, plan, log, documentPath, researchId, exhaustedBy } = block;
  const { running, timeline } = message;
  const phase = researchCardPhase(block, running ? "live" : (timeline.terminalStatus ?? undefined));
  const live = phase === "running";
  const title = report?.title ?? block.title ?? t("research.title");
  const path = report?.documentPath ?? documentPath;
  return (
    <Parts>
      <Part>
        <Txt color="muted" accessibilityLiveRegion="polite">
          {live
            ? researchLiveLine(block)
            : phase === "tile"
              ? researchModeLabel(block.mode)
              : t(`research.${phase}`)}
        </Txt>
        {live ? <Progress at={researchProgress(block)} /> : null}
        {report?.gist ? <Txt>{report.gist}</Txt> : null}
        {exhaustedBy ? <Txt variant="small">{exhaustedLabel(exhaustedBy)}</Txt> : null}
        <SourcesLine message={message} />
      </Part>
      {path && !live ? (
        <ResultCard
          icon="file"
          title={title}
          line={t(report ? "research.whole" : "research.draft")}
          onPress={() => look({ kind: "read", title, messageId, path })}
        />
      ) : null}
      {plan && plan.questions.length > 0 ? (
        <Part title={t("research.plan")}>
          {live ? (
            <Txt variant="small" color="muted">
              {planProgressLabel(block)}
            </Txt>
          ) : null}
          {plan.questions.map(({ id, text, status }) => (
            <View key={id} style={styles.question}>
              <View style={styles.mark}>
                {status === "done" ? (
                  <Icon name="check" size={16} color={colors.ink} />
                ) : status === "active" && live ? (
                  <Breathing style={[styles.dot, { backgroundColor: colors.ink }]} />
                ) : (
                  <View style={[styles.dot, { backgroundColor: colors.line }]} />
                )}
              </View>
              <Txt
                variant="small"
                color={status === "done" || status === "active" ? "ink" : "muted"}
                style={styles.words}
              >
                {text}
              </Txt>
            </View>
          ))}
        </Part>
      ) : null}
      {report && report.openQuestions.length > 0 ? (
        <Part title={t("research.open")}>
          {report.openQuestions.map((question) => (
            <Txt key={question} variant="small">
              {question}
            </Txt>
          ))}
        </Part>
      ) : null}
      {log.length > 0 ? (
        <Part title={t("research.steps")} key={researchId}>
          <Log lines={log} />
        </Part>
      ) : null}
    </Parts>
  );
}

const styles = StyleSheet.create({
  question: { flexDirection: "row", gap: 10 },
  mark: { width: 16, height: 20, alignItems: "center", justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  words: { flex: 1 },
});
