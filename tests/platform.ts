/** A stand-in for the platform and for the phone's vault, for the tests that talk to both. */
export const vault = new Map<string, string>();
export const secureStore = {
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 0,
  getItemAsync: async (key: string) => vault.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void vault.set(key, value),
  deleteItemAsync: async (key: string) => void vault.delete(key),
};

type Call = {
  path: string;
  query: string;
  method: string;
  token?: string;
  body?: unknown;
  credentials?: string;
  agent?: string;
};
/** A live answer the test writes itself, frame by frame. */
export class LiveAnswer {
  private queue: Uint8Array[] = [];
  private wake: (() => void) | null = null;
  private over = false;
  body = {
    getReader: () => ({
      read: async () => {
        while (this.queue.length === 0 && !this.over)
          await new Promise<void>((resolve) => (this.wake = resolve));
        const value = this.queue.shift();
        return value ? { done: false, value } : { done: true, value: undefined };
      },
      releaseLock: () => undefined,
    }),
  };
  say(event: string, data: unknown, id?: string) {
    const lines = [
      `event: ${event}`,
      ...(id ? [`id: ${id}`] : []),
      `data: ${JSON.stringify(data)}`,
    ];
    this.queue.push(new TextEncoder().encode(`${lines.join("\n")}\n\n`));
    this.wake?.();
  }
  get ended() {
    return this.over;
  }
  /** The connection ends, whether or not the answer has. */
  drop() {
    this.over = true;
    this.wake?.();
  }
}

/** An answer, a status for a refusal, or a refusal in the platform's own words. */
type Answer = (call: Call) => unknown;

export class Refusal {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {}
}

export const platform = {
  calls: [] as Call[],
  answers: {} as Record<string, Answer>,
  offline: false,
  reset(answers: Record<string, Answer>) {
    this.calls = [];
    this.answers = answers;
    this.offline = false;
    globalThis.fetch = jest.fn(async (address: string, init: RequestInit) => {
      if (this.offline) throw new TypeError("Network request failed");
      const headers = init.headers as Record<string, string>;
      const call = {
        path: new URL(address).pathname.replace("/api/v1", ""),
        query: new URL(address).search,
        method: init.method ?? "GET",
        agent: headers["User-Agent"],
        token: headers.Authorization?.replace("Bearer ", ""),
        body:
          init.body instanceof FormData
            ? init.body
            : (JSON.parse(String(init.body ?? "null")) ?? undefined),
        credentials: init.credentials,
      };
      this.calls.push(call);
      const said = this.answers[call.path]?.(call) ?? 404;
      if (said instanceof LiveAnswer) {
        init.signal?.addEventListener("abort", () => said.drop());
        return { ok: true, status: 200, body: said.body };
      }
      const status = said instanceof Refusal ? said.status : typeof said === "number" ? said : 200;
      const body = said instanceof Refusal ? { detail: { code: said.code } } : said;
      const bytes = async () => new ArrayBuffer(8);
      return { ok: status < 400, status, json: async () => body, arrayBuffer: bytes };
    }) as unknown as typeof fetch;
  },
};

/** A session as the bridge gives it. */
export const answer = (name: string, expiresIn = 28_800) => ({
  access_token: `access-${name}`,
  refresh_token: `refresh-${name}`,
  expires_in: expiresIn,
  user: { id: "u1", username: "maria", displayName: "Maria Lekka" },
});
