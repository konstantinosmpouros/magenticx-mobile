/** The top of a conversation: the past ones, what this one is about, a new one, and what can be done with it. */
import { useRouter } from "expo-router";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, type ViewInstance } from "react-native";

import { BarButton, MenuButton } from "@/shared/ui/BarButton";
import { useConversationMenu } from "@/shared/ui/manage";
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
  const more = useRef<ViewInstance>(null);
  return (
    <View style={styles.bar}>
      <MenuButton />
      {secret ? <PrivateMark /> : null}
      <Txt variant="label" accessibilityRole="header" numberOfLines={1} style={styles.title}>
        {secret ? t("private.title") : row?.title || conversation?.title || t("chats.untitled")}
      </Txt>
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

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingTop: 4 },
  title: { flex: 1, paddingHorizontal: 6 },
});
