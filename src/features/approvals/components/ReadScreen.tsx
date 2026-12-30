/**
 * One long value of a request, whole: a file the agent wants to write, a long brief.
 *
 * Only the lines in view are drawn, so a file of thousands opens at once. The yes and the no
 * stay on the request itself, where everything else it does is said too.
 */
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fonts, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { BackBar } from "@/shared/ui/BackBar";
import { useDock } from "@/shared/ui/dock";
import { Icon } from "@/shared/ui/Icon";
import { Markdown } from "@/shared/ui/markdown";
import { Screen } from "@/shared/ui/Screen";
import { Txt } from "@/shared/ui/Txt";
import { useRequest } from "@/shared/ui/waiting";
import { useWorkspace } from "@/shared/workspace";

import { rowsOf, type ReadRow } from "../reading";

type ReadScreenProps = {
  requestId: string;
  /** Which of the things it asks for, and which value of it. */
  at: number;
  field: number;
  /** Which of the files the value carries. Without it, their list. */
  file?: number;
};

export function ReadScreen({ requestId, at, field: index, file: chosen }: ReadScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const request = useWorkspace((work) => work.waiting.find((item) => item.id === requestId));
  const summary = useRequest(request?.kind === "approval" ? request.content : undefined)[at];
  const field = summary?.fields[index];
  const files = field?.files;
  const file = files?.[chosen ?? (files.length === 1 ? 0 : -1)];
  useDock({ shape: "down", pet: { state: "idle", label: "" } });

  if (!field)
    return (
      <Screen header={<BackBar />}>
        <Txt variant="title" accessibilityRole="header">
          {t("approval.gone")}
        </Txt>
      </Screen>
    );
  const fill = [styles.fill, { backgroundColor: colors.background, paddingTop: insets.top }];
  const content = [styles.content, { paddingBottom: insets.bottom + spacing.lg }];
  if (files && !file)
    return (
      <View style={fill}>
        <BackBar title={summary.title} />
        <FlatList
          data={files}
          keyExtractor={(_, at) => String(at)}
          contentContainerStyle={content}
          renderItem={({ item, index: place }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/approvals/text",
                  params: { id: requestId, at, field: index, file: place },
                })
              }
              style={({ pressed }) => [styles.file, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Txt numberOfLines={1} ellipsizeMode="middle" style={styles.name}>
                {item.name}
              </Txt>
              <Txt variant="small" color="muted">
                {t("approvalAction.lines", { ns: "chat", count: item.lines })}
              </Txt>
              <Icon name="next" size={18} color={colors.muted} />
            </Pressable>
          )}
        />
      </View>
    );
  if (field.kind === "markdown")
    return (
      <View style={fill}>
        <BackBar title={summary.title} />
        <ScrollView contentContainerStyle={content}>
          <Markdown text={field.value} />
        </ScrollView>
      </View>
    );
  const code = Boolean(file) || field.kind === "code";
  const rows = rowsOf(file?.text ?? field.value);
  // As wide as the last number, so every line begins at the same place.
  const gutter = { minWidth: String(rows.at(-1)?.number ?? rows.length).length * 9 };
  const numbered = code && !(field.kind === "code" && field.language === "diff");
  return (
    <View style={fill}>
      <BackBar title={file?.name ?? summary.title} />
      <FlatList
        data={rows}
        keyExtractor={({ key }) => key}
        initialNumToRender={40}
        contentContainerStyle={content}
        renderItem={({ item }) => (
          <Line row={item} code={code} gutter={numbered ? gutter : undefined} />
        )}
      />
    </View>
  );
}

type LineProps = { row: ReadRow; code: boolean; gutter?: { minWidth: number } };

function Line({ row, code, gutter }: LineProps) {
  if (!code) return <Txt selectable>{row.text || " "}</Txt>;
  return (
    <View style={styles.line}>
      {gutter ? (
        <Txt
          variant="small"
          color="muted"
          importantForAccessibility="no"
          style={[styles.number, gutter]}
        >
          {row.number ?? ""}
        </Txt>
      ) : null}
      <Txt variant="small" selectable style={styles.code}>
        {row.text || " "}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter, paddingTop: 8 },
  file: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 },
  name: { flex: 1 },
  line: { flexDirection: "row", gap: 14 },
  number: { fontFamily: fonts.mono, textAlign: "right" },
  code: { flex: 1, fontFamily: fonts.mono },
});
