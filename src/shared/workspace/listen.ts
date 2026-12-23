/**
 * Listen to something the platform tells piece by piece, for as long as it takes.
 *
 * It goes on over there whether or not the phone listens. So a lost connection is never
 * the end: it goes on from the last thing it heard. Only the last frame, a refusal or
 * `signal` stop it.
 */
import { carryStreamsWith, readSseStream, type SseEvent } from "@/core";
import { ApiError, authorized } from "@/shared/session";

const BACKOFF_MS = [500, 1000, 2000, 5000, 10_000, 20_000];
/** The bridge gives a sign of life every 15 seconds. Longer silence is a connection that died without a word. */
const SILENCE_MS = 40_000;
/** Asking again would bring the same no. */
const FINAL = [400, 401, 403, 404];

const sleeping = new Set<() => void>();

/** The phone is back: whoever waits to try again tries now. */
export function hurryListeners(): void {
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

type Listening = {
  signal: AbortSignal;
  /** The last thing heard, to go on from. */
  since: () => string | null;
  onOpen?: () => void;
  /** True when this was the last one. */
  onEvent: (event: SseEvent) => boolean;
};

export async function listen(
  path: string,
  { signal, since, onOpen, onEvent }: Listening,
): Promise<void> {
  let failures = 0;
  let ended = false;

  const once = async () => {
    const line = new AbortController();
    const cut = () => line.abort();
    signal.addEventListener("abort", cut);
    let silence = setTimeout(cut, SILENCE_MS);
    try {
      const last = since();
      const query = last ? `?since=${encodeURIComponent(last)}` : "";
      const response = await authorized(path + query, { live: true, signal: line.signal });
      if (!response.body) throw new Error("It came without its events");
      onOpen?.();
      await readSseStream(
        response.body,
        (event) => {
          if (!ended && !signal.aborted) ended = onEvent(event);
          if (ended) cut();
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
      await once();
    } catch (error) {
      if (error instanceof ApiError && FINAL.includes(error.status)) throw error;
    }
    if (ended || signal.aborted) return;
    await pause(BACKOFF_MS[Math.min(failures, BACKOFF_MS.length - 1)], signal);
    failures += 1;
  }
}

// The platform's own streams, copied into the core, are carried here too.
carryStreamsWith((path, { since, onOpen, onFrame }, signal = new AbortController().signal) =>
  listen(`${path}/events`, {
    signal,
    since: () => since?.() ?? null,
    onOpen,
    onEvent: ({ data }) => {
      const frame: unknown = JSON.parse(data);
      return Boolean(frame) && onFrame(frame) === "done";
    },
  }),
);
