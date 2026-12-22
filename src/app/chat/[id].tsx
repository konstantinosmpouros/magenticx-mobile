/** One conversation. */
import { useLocalSearchParams } from "expo-router";

import { ChatScreen } from "@/features/chat/components/ChatScreen";

export default function ChatRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatScreen key={id} conversationId={id} />;
}
