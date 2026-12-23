/** What the person said, in a bubble. Held, it offers what can be done with it. */
import * as Clipboard from "expo-clipboard";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View, type ViewInstance } from "react-native";

import { lookOf } from "@/shared/commands";
import { handOver } from "@/shared/files";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { FileTile } from "@/shared/ui/FileTile";
import { Found } from "@/shared/ui/Found";
import { Icon } from "@/shared/ui/Icon";
import { feelHold } from "@/shared/ui/manage";
import { openMenu, type MenuItem } from "@/shared/ui/menu";
import { Sheet } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";
import { viewPicture } from "@/shared/ui/viewer";
import { useWorkspace, type UserMessage } from "@/shared/workspace";

import { VersionSwitch } from "./VersionSwitch";

/** The edge of a picture sent with a message. */
const PICTURE = 132;
const HOLD_MS = 320;

type MyMessageProps = {
  message: UserMessage;
  conversationId: string;
  onEdit: (message: UserMessage) => void;
};

export function MyMessage({ message, conversationId, onEdit }: MyMessageProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const resend = useWorkspace((work) => work.resend);
  const { text, files, problem, versions, sending, command } = message;
  const errand = command ? lookOf(command, t) : null;
  const bubble = useRef<ViewInstance>(null);
  /** The text in a panel, where parts of it can be chosen. Not made before it is wanted. */
  const [choosing, setChoosing] = useState<boolean | null>(null);

  const open = () => {
    const { messages = [] } = useWorkspace.getState().conversations[conversationId] ?? {};
    // An answer being written has to end first.
    const busy = messages.some((item) => (item.role === "user" ? item.sending : item.running));
    const items: MenuItem[] = [
      {
        icon: "copy",
        label: t("actions.copy"),
        onPress: () =>
          void Clipboard.setStringAsync(text).then(() => toast(t("actions.copied"), true)),
      },
      { icon: "text", label: t("actions.select"), onPress: () => setChoosing(true) },
    ];
    if (!busy)
      items.push({ icon: "pen", label: t("actions.edit"), onPress: () => onEdit(message) });
    feelHold();
    openMenu(bubble.current, items);
  };
  return (
    <View style={styles.mine}>
      {files ? (
        <View style={styles.files}>
          {files.map((file) => (
            <FileTile
              key={file.id}
              file={file}
              size={PICTURE}
              onPress={
                file.image
                  ? () => viewPicture(files, file.id)
                  : file.uri
                    ? () => void handOver(file).then((done) => done || toast(t("file.failed")))
                    : undefined
              }
            />
          ))}
        </View>
      ) : null}
      {text || errand ? (
        <Pressable
          ref={bubble}
          accessibilityHint={t("actions.hold")}
          delayLongPress={HOLD_MS}
          onLongPress={open}
          style={({ pressed }) => [
            styles.bubble,
            { backgroundColor: colors.ink, transform: [{ scale: pressed ? 0.98 : 1 }] },
          ]}
        >
          {errand ? (
            <View style={styles.errand}>
              {errand.icon ? <Icon name={errand.icon} size={16} color={colors.onInk} /> : null}
              <Txt variant="label" color="onInk">
                {errand.label}
              </Txt>
            </View>
          ) : null}
          {text ? (
            <Txt color="onInk">
              <Found on="onInk">{text}</Found>
            </Txt>
          ) : null}
        </Pressable>
      ) : null}
      {versions && !sending ? (
        <VersionSwitch versions={versions} conversationId={conversationId} />
      ) : null}
      {problem ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => resend(conversationId, message.id)}
          hitSlop={10}
          style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
        >
          <Txt variant="small" color="muted" style={styles.problem}>
            {t(`chat.problem.${problem}`)} <Txt variant="label">{t("load.again")}</Txt>
          </Txt>
        </Pressable>
      ) : null}
      {choosing === null ? null : (
        <Sheet open={choosing} title={t("actions.select")} onClose={() => setChoosing(false)}>
          <Txt selectable style={styles.whole}>
            {text}
          </Txt>
        </Sheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mine: { alignSelf: "flex-end", alignItems: "flex-end", maxWidth: "86%", gap: spacing.sm },
  files: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: spacing.sm },
  bubble: { borderRadius: radius.inner, paddingVertical: spacing.md, paddingHorizontal: 17 },
  errand: { flexDirection: "row", alignItems: "center", gap: 7 },
  problem: { textAlign: "right" },
  whole: { paddingHorizontal: 10, paddingBottom: spacing.md },
});
