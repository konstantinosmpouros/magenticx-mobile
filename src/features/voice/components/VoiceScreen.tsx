/** Voice: the magnet opens into two controls and the pet is free, with the agent's name and the words above it. */
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/shared/theme/useTheme";
import { CallWords, useCall } from "@/shared/ui/call";
import { AgentTitle, ModeBar } from "@/shared/ui/modes";
import { useWorkspace } from "@/shared/workspace";

/** `conversationId`: the conversation it was opened from, which it goes on with. */
export function VoiceScreen({ conversationId }: { conversationId?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const agent = useWorkspace((work) => work.agents.find(({ id }) => id === work.agent)?.name);
  const call = useCall({ conversationId, name: agent ?? t("app.name") });
  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <ModeBar mode="voice" />
      <AgentTitle line={call.line} secret={call.secret} />
      <CallWords call={call} />
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
