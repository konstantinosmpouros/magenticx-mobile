/** The sign-in against a stand-in platform: what leaves the app, what comes back, and what is kept. */
import { isRunningInExpoGo } from "expo";
import type { ConfigContext } from "expo/config";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";

import { redirectSystemPath } from "@/app/+native-intent";
import { signInWith } from "@/features/auth/api";
import { openSignIn } from "@/features/auth/browser";
import { useSession } from "@/shared/session";

import appConfig from "../../app.config";
import { answer, platform, vault } from "../platform";

jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: {} } }));
jest.mock("expo", () => ({ isRunningInExpoGo: jest.fn() }));
jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
jest.mock("expo-crypto", () => ({
  getRandomBytes: jest.fn(),
  digestStringAsync: jest.fn(),
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  CryptoEncoding: { BASE64: "base64" },
}));
jest.mock("@/features/auth/browser", () => ({
  openSignIn: jest.fn(),
  returnedAddress: () => null,
  attempts: new Map(),
}));
const { createHash, randomBytes } = jest.requireActual("node:crypto");
const browser = jest.mocked(openSignIn);

/** The app as app.config.ts builds it. */
function buildAs(variant: string) {
  process.env.APP_VARIANT = variant;
  Constants.expoConfig!.extra = appConfig({ config: {} } as ConfigContext).extra;
}

beforeEach(async () => {
  buildAs("development");
  jest
    .mocked(Crypto.getRandomBytes)
    .mockImplementation((size) => new Uint8Array(randomBytes(size)));
  jest
    .mocked(Crypto.digestStringAsync)
    .mockImplementation(async (_, text) => createHash("sha256").update(text).digest("base64"));
  browser.mockReset();
  vault.clear();
  platform.reset({
    "/auth/config": () => ({
      providers: [
        { id: "entra", brand: "microsoft" },
        { id: "oracle", brand: "oracle" },
      ],
    }),
    "/auth/app/token": () => answer("1"),
  });
  await useSession.getState().restore();
});

const comesBackWith = (query: string) =>
  browser.mockResolvedValue(`exp://127.0.0.1:8081/--/sign-in?${query}`);

it("trades the browser's code and its own secret for a session, and keeps it", async () => {
  comesBackWith("code=one-time");
  expect(await signInWith("microsoft")).toBe("signedIn");

  const opened = new URL(browser.mock.calls[0][0]);
  expect(opened.pathname).toBe("/api/v1/auth/oidc/login");
  expect(opened.searchParams.get("provider")).toBe("entra");
  const { code, verifier } = platform.calls.at(-1)?.body as { code: string; verifier: string };
  expect(code).toBe("one-time");
  expect(verifier).toMatch(/^[0-9a-f]{64}$/);
  // The browser saw the hash, never the secret.
  expect(opened.searchParams.get("challenge")).toBe(
    createHash("sha256").update(verifier).digest("base64url"),
  );
  expect(opened.href).not.toContain(verifier);

  expect(vault.get("session.refresh")).toBe("refresh-1");
  // Kept already, but the welcome comes before the app opens.
  expect(useSession.getState().status).toBe("signedOut");
  useSession.getState().open();
  expect(useSession.getState()).toMatchObject({ status: "signedIn", provider: "microsoft" });
});

it("comes back on the build's own address, and the router keeps the sign-in's screen", async () => {
  const address = "https://agents.magenticx.com/app/preview/sign-in";
  buildAs("preview");
  jest.mocked(isRunningInExpoGo).mockReturnValue(false);
  browser.mockResolvedValue(`${address}?code=one-time`);
  expect(await signInWith("microsoft")).toBe("signedIn");
  expect(new URL(browser.mock.calls[0][0]).searchParams.get("app")).toBe("app-preview");
  expect(browser.mock.calls[0][1]).toBe(address);

  const opens = (path: string) => redirectSystemPath({ path, initial: false });
  expect(opens(`${address}?code=one-time`)).toBe("/sign-in");
  expect(opens("/app/sign-in?code=one-time")).toBe("/sign-in");
  expect(opens("/chat/1")).toBe("/chat/1");
});

it.each([
  [true, "expo-go", "exp://127.0.0.1:8081/--/sign-in"],
  [false, "dev", "magenticx-dev://sign-in"],
])(
  "asks to be opened at an address it answers (in Expo Go: %s)",
  async (inExpoGo, app, address) => {
    jest.mocked(isRunningInExpoGo).mockReturnValue(inExpoGo);
    comesBackWith("code=one-time");
    await signInWith("microsoft");
    const [opened, returnAddress] = browser.mock.calls[0];
    expect(new URL(opened).searchParams.get("app")).toBe(app);
    expect(returnAddress).toBe(address);
  },
);

it.each([
  ["error=denied", "denied"],
  ["error=disabled", "denied"],
  ["error=conflict", "failed"],
  ["something=else", "failed"],
])("reads %s as %s", async (query, result) => {
  comesBackWith(query);
  expect(await signInWith("microsoft")).toBe(result);
  expect(vault.size).toBe(0);
});

it("says nothing went wrong when the browser was closed", async () => {
  browser.mockResolvedValue(null);
  expect(await signInWith("oracle")).toBe("cancelled");
});

it("notices the missing network before it opens a browser", async () => {
  platform.offline = true;
  expect(await signInWith("microsoft")).toBe("offline");
  expect(browser).not.toHaveBeenCalled();
});

it("does not keep an account that is being deleted", async () => {
  platform.answers["/auth/app/token"] = () => ({ ...answer("1"), pendingDeletion: {} });
  comesBackWith("code=one-time");
  expect(await signInWith("microsoft")).toBe("closing");
  expect(vault.size).toBe(0);
});
