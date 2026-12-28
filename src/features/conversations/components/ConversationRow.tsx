/**
 * A past conversation in the list: its title, and whether it is still working or has something
 * new. One asked on the side of another hangs from it on a thin line; the other folds them away.
 */
import { memo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View, type ViewInstance } from "react-native";

import { TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { feelHold, useConversationMenu } from "@/shared/ui/manage";
import { Txt } from "@/shared/ui/Txt";

import type { Line } from "../search";
import { WorkingDots } from "./WorkingDots";

type RowProps = Line & {
  /** Its dots move: only while somebody can see them. */
  moves: boolean;
  onOpen: (id: string) => void;
  onFold: (id: string) => void;
};

const HOLD_MS = 320;

export const ConversationRow = memo(function ConversationRow({
  item,
  under,
  open,
  unread,
  running,
  moves,
  onOpen,
  onFold,
}: RowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const row = useRef<ViewInstance>(null);
  const openMenu = useConversationMenu();
  const title = item.title || t("chats.untitled");
  /** The mark comes when the answer is there: until then it has its dots. */
  const news = unread && !running;
  const state = running ? t("chats.running") : news ? t("chats.unread") : null;
  const label = [title, under && t("chats.aside"), item.agent, state].filter(Boolean).join(", ");
  return (
    <View style={styles.line}>
      {under ? (
        <>
          <View style={[styles.branch, { borderColor: colors.muted }]} />
          {under === "more" ? (
            <View style={[styles.trunk, { backgroundColor: colors.muted }]} />
          ) : null}
        </>
      ) : null}
      <Pressable
        ref={row}
        accessibilityHint={t("actions.hold")}
        delayLongPress={HOLD_MS}
        onLongPress={() => {
          feelHold();
          openMenu(row.current, item.id);
        }}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => onOpen(item.id)}
        style={({ pressed }) => [
          styles.row,
          under ? styles.under : null,
          { opacity: pressed ? 0.5 : 1 },
        ]}
      >
        <Txt variant={news ? "label" : "body"} numberOfLines={1} style={styles.title}>
          {title}
        </Txt>
        {running ? (
          <WorkingDots moves={moves} />
        ) : news ? (
          <View style={[styles.dot, { backgroundColor: colors.ink }]} />
        ) : null}
      </Pressable>
      {open === undefined ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(open ? "chats.hideAside" : "chats.showAside", { title })}
          accessibilityState={{ expanded: open }}
          onPress={() => onFold(item.id)}
          style={({ pressed }) => [styles.fold, { opacity: pressed ? 0.5 : 1 }]}
        >
          <View style={open ? styles.up : null}>
            <Icon name="chevron" size={18} color={colors.muted} />
          </View>
        </Pressable>
      )}
    </View>
  );
});

/** Where the line hangs: under the first letters of the conversation it belongs to. */
const TRUNK = 20;
const THIN = 1;

const styles = StyleSheet.create({
  line: { flexDirection: "row" },
  row: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: TOUCH,
    paddingHorizontal: 14,
  },
  under: { paddingLeft: 42 },
  branch: {
    ...{ position: "absolute", left: TRUNK, top: 0, width: 14, height: "50%", opacity: 0.6 },
    ...{ borderLeftWidth: THIN, borderBottomWidth: THIN, borderBottomLeftRadius: 9 },
  },
  trunk: {
    ...{ position: "absolute", left: TRUNK, top: 0, bottom: 0, width: THIN, opacity: 0.6 },
  },
  title: { flex: 1 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  fold: { width: TOUCH, minHeight: TOUCH, alignItems: "center", justifyContent: "center" },
  up: { transform: [{ rotate: "180deg" }] },
});
