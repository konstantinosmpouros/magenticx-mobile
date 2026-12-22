/** A new conversation: pick who it is for, or just write and Omni takes it. */
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { spacing } from "@/shared/theme/tokens";
import { BackBar } from "@/shared/ui/BackBar";
import { useDock } from "@/shared/ui/dock";
import { Screen } from "@/shared/ui/Screen";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

export function NewChatScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const agents = useWorkspace((work) => work.agents);
  const begin = useWorkspace((work) => work.begin);
  const send = useWorkspace((work) => work.send);
  const first = agents[0]?.name ?? "";

  // The new conversation takes this screen's place, so back goes home.
  const open = (agent: string, text?: string) => {
    const id = begin(agent);
    if (text !== undefined) send(id, text);
    router.replace(`/chat/${id}`);
  };

  useDock({
    shape: "composer",
    composer: {
      placeholder: t("chat.writeTo", { agent: first }),
      onSend: (text) => open(first, text),
    },
    pet: { state: "idle", label: t("voice.talk"), onPress: () => router.push("/voice") },
  });

  return (
    <Screen header={<BackBar />}>
      <Txt variant="title" accessibilityRole="header">
        {t("chat.who")}
      </Txt>
      <View style={styles.agents}>
        {agents.map((agent) => (
          <Pressable
            key={agent.id}
            accessibilityRole="button"
            onPress={() => open(agent.name)}
            style={({ pressed }) => [styles.agent, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Txt variant="heading">{agent.name}</Txt>
            <Txt variant="small" color="muted">
              {agent.purpose}
            </Txt>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  agents: { paddingTop: spacing.lg },
  agent: { paddingVertical: 14 },
});
