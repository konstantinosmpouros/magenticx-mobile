/**
 * Follow a running answer to its end.
 *
 * The answer is written on the platform whether or not the phone listens. So a lost
 * connection is never the end: it goes on from the last event it saw, for as long as
 * it takes. Only the answer's last frame, a refusal or `signal` stop it.
 */
import {
  INFERENCE_BASE_PATH,
  readSseStream,
  transformInferenceRunEvent,
  type InferenceRunEvent,
} from "@/core";
import { ApiError, authorized } from "@/shared/session";

const BACKOFF_MS = [500, 1000, 2000, 5000, 10_000, 20_000];
/** The bridge gives a sign of life every 15 seconds. Longer silence is a connection that died without a word. */
const SILENCE_MS = 40_000;
/** Asking again would bring the same no. */
const FINAL = [400, 401, 403, 404];

const sleeping = new Set<() => void>();

/** The phone is back: whoever waits to try again tries now. */
export function hurryFollowers(): void {
  for (const wake of [...sleeping]) wake();
}

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const wake = () => {
      clearTimeout(timer);
      sleeping.delete(wake);
      signal.removeEventListener("abort", wake);
      resolve();
    };
    const timer = setTimeout(wake, ms);
    sleeping.add(wake);
    signal.addEventListener("abort", wake);
  });
}

type Follow = {
  userId: string;
  runId: string;
  signal: AbortSignal;
  onEvent: (event: InferenceRunEvent) => void;
};

export async function followRun({ userId, runId, signal, onEvent }: Follow): Promise<void> {
  const path = `${INFERENCE_BASE_PATH}/runs/${encodeURIComponent(userId)}/${encodeURIComponent(runId)}/events`;
  let since: string | null = null;
  let failures = 0;
  let ended = false;

  const listen = async () => {
    const line = new AbortController();
    const cut = () => line.abort();
    signal.addEventListener("abort", cut);
    let silence = setTimeout(cut, SILENCE_MS);
    try {
      const query: string = since ? `?since=${encodeURIComponent(since)}` : "";
      const response = await authorized(path + query, { live: true, signal: line.signal });
      if (!response.body) throw new Error("The answer came without its events");
      await readSseStream(
        response.body,
        ({ event, id, data }) => {
          if (ended || !["snapshot", "event", "terminal"].includes(event)) return;
          const frame: unknown = JSON.parse(data);
          if (frame) onEvent(transformInferenceRunEvent(frame));
          if (event === "event") since = id;
          ended = event === "terminal";
        },
        () => {
          failures = 0;
          clearTimeout(silence);
          silence = setTimeout(cut, SILENCE_MS);
        },
      );
    } finally {
      clearTimeout(silence);
      signal.removeEventListener("abort", cut);
    }
  };

  while (!ended && !signal.aborted) {
    try {
      await listen();
    } catch (error) {
      if (error instanceof ApiError && FINAL.includes(error.status)) throw error;
    }
    if (ended || signal.aborted) return;
    await pause(BACKOFF_MS[Math.min(failures, BACKOFF_MS.length - 1)], signal);
    failures += 1;
  }
}
