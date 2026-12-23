/** A past conversation in the list: its title, and whether it is still working or has something new. */
import { memo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View, type ViewInstance } from "react-native";

import { TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { feelHold, useConversationMenu } from "@/shared/ui/manage";
import { Txt } from "@/shared/ui/Txt";
import type { ConversationSummary } from "@/shared/workspace";

import { WorkingDots } from "./WorkingDots";

type RowProps = {
  item: ConversationSummary;
  /** Its dots move: only while somebody can see them. */
  moves: boolean;
  onOpen: (id: string) => void;
};

const HOLD_MS = 320;

export const ConversationRow = memo(function ConversationRow({ item, moves, onOpen }: RowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const row = useRef<ViewInstance>(null);
  const openMenu = useConversationMenu();
  const title = item.title || t("chats.untitled");
  const state = item.running ? t("chats.running") : item.unread ? t("chats.unread") : null;
  return (
    <Pressable
      ref={row}
      accessibilityHint={t("actions.hold")}
      delayLongPress={HOLD_MS}
      onLongPress={() => {
        feelHold();
        openMenu(row.current, item.id);
      }}
      accessibilityRole="button"
      accessibilityLabel={[title, item.agent, state].filter(Boolean).join(", ")}
      onPress={() => onOpen(item.id)}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.5 : 1 }]}
    >
      <Txt numberOfLines={1} style={styles.title}>
        {title}
      </Txt>
      {item.running ? (
        <WorkingDots moves={moves} />
      ) : item.unread ? (
        <View style={[styles.dot, { backgroundColor: colors.ink }]} />
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: TOUCH,
    paddingHorizontal: 14,
  },
  title: { flex: 1 },
  dot: { width: 9, height: 9, borderRadius: 5 },
});
