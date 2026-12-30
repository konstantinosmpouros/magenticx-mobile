/** One long value of a request, whole. Its address says only which one, never what is in it. */
import { useLocalSearchParams } from "expo-router";

import { ReadScreen } from "@/features/approvals/components/ReadScreen";

type Params = { id: string; at: string; field: string; file?: string };

export default function ApprovalTextRoute() {
  const { id = "", at, field, file } = useLocalSearchParams<Params>();
  return (
    <ReadScreen
      requestId={id}
      at={Number(at)}
      field={Number(field)}
      file={file === undefined ? undefined : Number(file)}
    />
  );
}
