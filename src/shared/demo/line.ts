/** A live answer that is made on the phone: the same bytes, in the same shape, as one from the platform. */
export type Line = { response: Response; say: (event: string, data: unknown) => void };

/** `onEnd`: whoever listened has gone. */
export function lineTo(signal: AbortSignal | undefined, onEnd: () => void = () => undefined): Line {
  const waiting: Uint8Array[] = [];
  let wake: () => void = () => undefined;
  let over = false;
  signal?.addEventListener("abort", () => {
    over = true;
    onEnd();
    wake();
  });
  const read = async () => {
    while (waiting.length === 0 && !over) await new Promise<void>((done) => (wake = done));
    const value = waiting.shift();
    return value ? { done: false, value } : { done: true, value: undefined };
  };
  // React Native's own `Response` cannot hold something that is still being written.
  const body = { getReader: () => ({ read, releaseLock: () => undefined }) };
  return {
    response: { ok: true, status: 200, body } as unknown as Response,
    say: (event, data) => {
      waiting.push(new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      wake();
    },
  };
}
