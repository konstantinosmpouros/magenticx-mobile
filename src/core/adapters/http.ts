/**
 * Stands in for the platform's `shared/lib/http`, which signs its requests with the
 * browser's cookies. The copied API modules ask through here, and the app says once,
 * at start, who carries a request (`shared/session`, with the person's token).
 */
import type { ZodType } from "zod";

export type PlatformRequest = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};
type Carrier = (path: string, request: PlatformRequest) => Promise<Response>;

/** What the copied modules pass. The rest of it is the browser's business: cookies, words, retries. */
type Options<T> = {
  method?: string;
  body?: unknown;
  csrf?: boolean;
  fallbackMessage?: string;
  errorMessages?: Partial<Record<number, string>>;
  schema?: ZodType<T>;
  signal?: AbortSignal;
};

let carry: Carrier = () => Promise.reject(new Error("Nobody carries the requests yet"));

export function carryRequestsWith(carrier: Carrier): void {
  carry = carrier;
}

const plain = ({ method, body, signal }: Options<unknown>): PlatformRequest => ({
  method: method as PlatformRequest["method"],
  body,
  signal,
});

export async function requestJson<T = unknown>(path: string, options: Options<T> = {}): Promise<T> {
  const data: unknown = await (await carry(path, plain(options))).json();
  return options.schema ? options.schema.parse(data) : (data as T);
}

export async function requestVoid(path: string, options: Options<unknown> = {}): Promise<void> {
  await carry(path, plain(options));
}
