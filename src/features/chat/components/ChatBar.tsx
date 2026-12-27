/**
 * The top of a conversation: the past ones, what this one is about, a new one, and what can be
 * done with it. One asked on the side has the way back to its own conversation over its title.
 */
import { useRouter } from "expo-router";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View, type ViewInstance } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { BarButton, MenuButton } from "@/shared/ui/BarButton";
import { Icon } from "@/shared/ui/Icon";
import { useConversationMenu, useOpen } from "@/shared/ui/manage";
import { PrivateMark } from "@/shared/ui/modes";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

type ChatBarProps = { conversationId: string; onFind: () => void };

export function ChatBar({ conversationId, onFind }: ChatBarProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const row = useWorkspace((work) => work.recent.find(({ id }) => id === conversationId));
  const conversation = useWorkspace((work) => work.conversations[conversationId]);
  const secret = conversation?.private === true;
  const openMenu = useConversationMenu();
  const parentId = conversation?.parentId ?? row?.parentId;
  const more = useRef<ViewInstance>(null);
  return (
    <View style={styles.bar}>
      <MenuButton />
      {secret ? <PrivateMark /> : null}
      <View style={[styles.titles, parentId ? styles.two : null]}>
        {parentId ? <ParentLine parentId={parentId} /> : null}
        <Txt variant="label" accessibilityRole="header" numberOfLines={1}>
          {secret ? t("private.title") : row?.title || conversation?.title || t("chats.untitled")}
        </Txt>
      </View>
      <BarButton icon="compose" label={t("chats.new")} onPress={() => router.dismissTo("/")} />
      <BarButton
        ref={more}
        icon="dots"
        label={t("manage.more")}
        // Until the platform has it there is nothing to do with it.
        disabled={!row && !(conversation?.saved && conversation.state === "ready")}
        onPress={() => openMenu(more.current, conversationId, { onFind })}
      />
    </View>
  );
}

/** The conversation this one was asked beside. A tap goes back to it. */
function ParentLine({ parentId }: { parentId: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const open = useOpen();
  // A private one, or one older than the list, has no name to show.
  const title = useWorkspace(({ recent }) => recent.find(({ id }) => id === parentId)?.title);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title ? t("chat.backTo", { title }) : t("chat.parent")}
      hitSlop={{ top: 14, bottom: 8, left: 6, right: 6 }}
      onPress={() => open(parentId)}
      style={({ pressed }) => [styles.parent, { opacity: pressed ? 0.5 : 1 }]}
    >
      <Icon name="upLeft" size={13} color={colors.muted} />
      <Txt variant="small" color="muted" numberOfLines={1} style={styles.parentTitle}>
        {title || t("chat.parent")}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingTop: 4 },
  titles: { flex: 1, paddingHorizontal: 6 },
  /** Two lines leave some room to the words under them. */
  two: { paddingBottom: 6 },
  parent: { flexDirection: "row", alignItems: "center", gap: 5 },
  parentTitle: { flexShrink: 1 },
});
