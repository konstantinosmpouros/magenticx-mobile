/** One request for approval. */
import { useLocalSearchParams } from "expo-router";

import { ApprovalScreen } from "@/features/approvals/components/ApprovalScreen";

export default function ApprovalRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ApprovalScreen key={id} requestId={id} />;
}
