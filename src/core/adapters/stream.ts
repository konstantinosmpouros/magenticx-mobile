/**
 * Stands in for the platform's `shared/lib/api/reconnecting-stream`, which lives on the
 * browser's own events. As with the requests, the app says once who carries a stream.
 */
export type StreamHandlers = {
  /** The last thing seen, to go on from. Without it the stream begins with now. */
  since?: () => string | null;
  /** After every connection: what was missed in between can be asked for. */
  onOpen?: () => void;
  onFrame: (frame: unknown) => "done" | void;
};
type Carrier = (path: string, handlers: StreamHandlers, signal?: AbortSignal) => Promise<void>;

let carry: Carrier = () => Promise.reject(new Error("Nobody carries the streams yet"));

export function carryStreamsWith(carrier: Carrier): void {
  carry = carrier;
}

export const runReconnectingStream: Carrier = (path, handlers, signal) =>
  carry(path, handlers, signal);
