/** Follow a running answer to its end, however often the connection is lost. */
import { INFERENCE_BASE_PATH, transformInferenceRunEvent, type InferenceRunEvent } from "@/core";

import { listen } from "./listen";

type Follow = {
  userId: string;
  runId: string;
  signal: AbortSignal;
  onEvent: (event: InferenceRunEvent) => void;
};

export async function followRun({ userId, runId, signal, onEvent }: Follow): Promise<void> {
  const path = `${INFERENCE_BASE_PATH}/runs/${encodeURIComponent(userId)}/${encodeURIComponent(runId)}/events`;
  let last: string | null = null;
  await listen(path, {
    signal,
    since: () => last,
    onEvent: ({ event, id, data }) => {
      if (!["snapshot", "event", "terminal"].includes(event)) return false;
      const frame: unknown = JSON.parse(data);
      if (frame) onEvent(transformInferenceRunEvent(frame));
      if (event === "event") last = id;
      return event === "terminal";
    },
  });
}
