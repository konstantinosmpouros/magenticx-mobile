/** One request to the platform. No cookies, ever: next to a token, one would make the bridge refuse the request. */
import { fetch as liveFetch } from "expo/fetch";
import { z } from "zod";

import type { PlatformRequest } from "@/core";
import { readEnv } from "@/shared/config/env";

import { AGENT } from "./agent";

/** No answer came: no network, or the platform is down. */
export class OfflineError extends Error {}

/** The platform answered, and the answer is no. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    /** The platform's own name for the reason, when it gives one: `provider_inactive`. */
    readonly code?: string,
  ) {
    super(`The platform answered ${status}`);
  }
}

const TIMEOUT_MS = 20_000;
/** Files travel inside the request, and a phone's connection sends slowly. */
const UPLOAD_TIMEOUT_MS = 180_000;
const LARGE = 256 * 1024;

export type RequestOptions = PlatformRequest & {
  token?: string;
  /** An answer that arrives piece by piece. React Native's own `fetch` would hold it back to the end. */
  live?: boolean;
  /** Fields and files, in place of `body`. */
  form?: FormData;
  /** Ends the request, and a live answer with it. */
  signal?: AbortSignal;
};

export async function send(path: string, options: RequestOptions = {}): Promise<Response> {
  const { method = "GET", token, body, form, live = false, signal } = options;
  const text = body === undefined ? undefined : JSON.stringify(body);
  const abort = new AbortController();
  const end = () => abort.abort();
  if (signal?.aborted) end();
  signal?.addEventListener("abort", end);
  const large = form !== undefined || (text !== undefined && text.length > LARGE);
  const timer = setTimeout(end, large ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS);
  const request = {
    method,
    credentials: "omit" as const,
    signal: abort.signal,
    headers: {
      "User-Agent": AGENT,
      Accept: live ? "text/event-stream" : "application/json",
      ...(text === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: form ?? text,
  };
  let response: Response;
  try {
    const address = readEnv().apiUrl + path;
    // The two answer alike as far as the app reads them. Only the types say otherwise.
    response = live
      ? ((await liveFetch(address, request)) as unknown as Response)
      : await fetch(address, request);
  } catch {
    throw new OfflineError("No answer from the platform");
  } finally {
    clearTimeout(timer);
    if (!live) signal?.removeEventListener("abort", end);
  }
  if (!response.ok) throw new ApiError(response.status, await reasonOf(response));
  return response;
}

const RefusalSchema = z.object({ detail: z.object({ code: z.string() }) });

async function reasonOf(response: Response): Promise<string | undefined> {
  const said: unknown = await response.json().catch(() => null);
  return RefusalSchema.safeParse(said).data?.detail.code;
}

/** The same, with an answer of a known shape. */
export async function ask<T>(
  schema: z.ZodType<T>,
  path: string,
  options?: RequestOptions,
): Promise<T> {
  const response = await send(path, options);
  return schema.parse(await response.json());
}
