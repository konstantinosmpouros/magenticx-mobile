/** One request to the platform. No cookies, ever: next to a token, one would make the bridge refuse the request. */
import { z } from "zod";

import { readEnv } from "@/shared/config/env";

/** No answer came: no network, or the platform is down. */
export class OfflineError extends Error {}

/** The platform answered, and the answer is no. */
export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`The platform answered ${status}`);
  }
}

const TIMEOUT_MS = 20_000;

export type RequestOptions = { method?: "GET" | "POST"; token?: string; body?: unknown };

export async function send(path: string, options: RequestOptions = {}): Promise<Response> {
  const { method = "GET", token, body } = options;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(readEnv().apiUrl + path, {
      method,
      credentials: "omit",
      signal: abort.signal,
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new OfflineError("No answer from the platform");
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) throw new ApiError(response.status);
  return response;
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
