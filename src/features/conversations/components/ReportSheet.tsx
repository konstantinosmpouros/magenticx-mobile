/** Tells the people of the platform that something is wrong with a conversation, or with one answer. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import type { ConversationReportPayload } from "@/core";
import { radius, TOUCH, typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/ui/Button";
import { Sheet, usePanels, type PanelSubject } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";
import { report } from "@/shared/workspace";

/** As the platform knows them. */
const REASONS = ["Unsafe", "Wrong", "Policy", "Bug", "Spam", "Abuse", "Privacy", "Other"] as const;
type Reason = (typeof REASONS)[number];
/** The platform's own limit. */
const LONGEST = 2000;
const PILL = 38;

export function ReportSheet() {
  const { t } = useTranslation();
  const { sheet, about, closeSheet } = usePanels();
  return (
    <Sheet
      open={sheet === "report"}
      title={t(about?.messageId ? "report.answer" : "report.whole")}
      onClose={closeSheet}
    >
      {about ? <Form {...about} onDone={closeSheet} /> : null}
    </Sheet>
  );
}

function Form({ conversationId, messageId, onDone }: PanelSubject & { onDone: () => void }) {
  const { t } = useTranslation();
  const { mode, colors } = useTheme();
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!reason) return;
    const what: ConversationReportPayload = {
      ...{ reason, messageId },
      details: details.trim() || undefined,
    };
    setSending(true);
    const problem = await report(conversationId, what);
    setSending(false);
    // It stays as it was written, to be sent again.
    if (problem) return toast(t(`manage.problem.${problem === "offline" ? "offline" : "failed"}`));
    onDone();
    toast(t("report.sent"), true);
  };
  return (
    <>
      <Txt color="muted" style={styles.words}>
        {t("report.ask")}
      </Txt>
      <View accessibilityRole="radiogroup" style={styles.reasons}>
        {REASONS.map((name) => {
          const chosen = name === reason;
          return (
            <Pressable
              key={name}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              hitSlop={(TOUCH - PILL) / 2}
              onPress={() => setReason(name)}
              style={({ pressed }) => [
                styles.reason,
                { backgroundColor: chosen ? colors.ink : colors.soft, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Txt variant="small" color={chosen ? "onInk" : "ink"}>
                {t(`report.reasons.${name}`)}
              </Txt>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        multiline
        maxLength={LONGEST}
        accessibilityLabel={t("report.details")}
        placeholder={t("report.details")}
        placeholderTextColor={colors.muted}
        selectionColor={colors.muted}
        cursorColor={colors.ink}
        keyboardAppearance={mode}
        onChangeText={setDetails}
        maxFontSizeMultiplier={1.3}
        style={[typography.body, styles.field, { color: colors.ink, backgroundColor: colors.soft }]}
      />
      <View style={styles.row}>
        <Button
          label={t("report.send")}
          disabled={!reason || sending}
          onPress={() => void send()}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  words: { paddingHorizontal: 10 },
  reasons: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingVertical: 16 },
  reason: {
    height: PILL,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: PILL / 2,
  },
  field: {
    minHeight: 92,
    maxHeight: 160,
    lineHeight: undefined,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: radius.inner,
    textAlignVertical: "top",
    outlineWidth: 0,
  },
  row: { flexDirection: "row", paddingTop: 12 },
});
