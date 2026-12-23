/** Another name for a conversation. */
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TextInput, View } from "react-native";

import { radius, typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/ui/Button";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import { rename, useWorkspace } from "@/shared/workspace";

/** The platform's own limit. */
const LONGEST = 200;

export function RenameSheet() {
  const { t } = useTranslation();
  const { mode, colors } = useTheme();
  const { sheet, about, closeSheet } = usePanels();
  const id = about?.conversationId;
  const title = useWorkspace((work) => work.recent.find((row) => row.id === id)?.title ?? "");
  /** The field keeps its own text. */
  const next = useRef<string | null>(null);

  const save = async () => {
    const wanted = next.current?.trim();
    next.current = null;
    closeSheet();
    if (!id || !wanted || wanted === title) return;
    const problem = await rename(id, wanted);
    if (problem) toast(t(`manage.problem.${problem === "offline" ? "offline" : "failed"}`));
  };
  return (
    <Sheet
      open={sheet === "rename"}
      title={t("manage.rename")}
      onClose={() => {
        next.current = null;
        closeSheet();
      }}
    >
      <TextInput
        autoFocus
        defaultValue={title}
        maxLength={LONGEST}
        accessibilityLabel={t("manage.name")}
        selectionColor={colors.muted}
        cursorColor={colors.ink}
        keyboardAppearance={mode}
        onChangeText={(text) => {
          next.current = text;
        }}
        onSubmitEditing={() => void save()}
        returnKeyType="done"
        maxFontSizeMultiplier={1.3}
        style={[typography.body, styles.field, { color: colors.ink, backgroundColor: colors.soft }]}
      />
      <View style={styles.row}>
        <Button label={t("manage.save")} onPress={() => void save()} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 56,
    lineHeight: undefined,
    paddingVertical: 0,
    paddingHorizontal: 18,
    borderRadius: radius.inner,
    outlineWidth: 0,
  },
  row: { flexDirection: "row", paddingTop: 12 },
});
