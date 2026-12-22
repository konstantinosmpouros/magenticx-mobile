/** Voice, on its own or going on with a conversation. */
import { useLocalSearchParams } from "expo-router";

import { VoiceScreen } from "@/features/voice/components/VoiceScreen";

export default function VoiceRoute() {
  const { conversation } = useLocalSearchParams<{ conversation?: string }>();
  return <VoiceScreen conversationId={conversation} />;
}
