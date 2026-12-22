/** A stand-in for the platform and for the phone's vault, for the tests that talk to both. */
export const vault = new Map<string, string>();
export const secureStore = {
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 0,
  getItemAsync: async (key: string) => vault.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void vault.set(key, value),
  deleteItemAsync: async (key: string) => void vault.delete(key),
};

type Call = { path: string; token?: string; body?: unknown; credentials?: string };
/** An answer, or a status for a refusal. */
type Answer = (call: Call) => unknown;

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
        token: headers.Authorization?.replace("Bearer ", ""),
        body: init.body ? JSON.parse(String(init.body)) : undefined,
        credentials: init.credentials,
      };
      this.calls.push(call);
      const said = this.answers[call.path]?.(call) ?? 404;
      const status = typeof said === "number" ? said : 200;
      return { ok: status < 400, status, json: async () => said } as Response;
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
