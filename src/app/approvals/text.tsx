/** One long value of a request, whole. Its address says only which one, never what is in it. */
import { useLocalSearchParams } from "expo-router";

import { ReadScreen } from "@/features/approvals/components/ReadScreen";

export default function ApprovalTextRoute() {
  const { id = "", at, field } = useLocalSearchParams<{ id: string; at: string; field: string }>();
  return <ReadScreen requestId={id} at={Number(at)} field={Number(field)} />;
}
