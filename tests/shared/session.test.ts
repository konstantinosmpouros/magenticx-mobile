/** The session's life: kept, brought back, renewed once at a time, and ended for good. */
import { authorized, SessionAnswerSchema, useSession } from "@/shared/session";

import { answer, platform, vault } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);

const session = () => useSession.getState();
const signIn = async (expiresIn?: number) => {
  await session().admit(SessionAnswerSchema.parse(answer("1", expiresIn)), "microsoft");
  session().open();
};
const renewals = () => platform.calls.filter(({ path }) => path === "/auth/app/refresh");

beforeEach(async () => {
  vault.clear();
  platform.reset({
    "/auth/session": ({ token }) => (token === "access-old" ? 401 : {}),
    "/auth/app/refresh": () => answer("2"),
    "/auth/logout": () => ({}),
    "/thing": () => ({}),
  });
  await session().restore();
});

it("asks for a sign-in when nothing is kept", () => {
  expect(session().status).toBe("signedOut");
});

it("is still signed in after a restart, also without a network", async () => {
  await signIn();
  useSession.setState({ status: "restoring", user: null });
  platform.offline = true;
  await session().restore();
  expect(session()).toMatchObject({ status: "signedIn", user: { displayName: "Maria Lekka" } });
});

it("learns a new name and photo at the start, and keeps them", async () => {
  await signIn();
  const user = {
    id: "u1",
    username: "maria",
    displayName: "Maria L.",
    avatarUpdatedAt: "2026-12-01",
  };
  platform.answers["/auth/session"] = () => ({ user });
  await session().restore();
  expect(session().user).toEqual(user);
  expect(JSON.parse(vault.get("session.rest") ?? "{}")).toMatchObject({ user });
  // The photo is not public: an answer about someone else changes nothing.
  platform.answers["/auth/session"] = () => ({ user: { ...user, id: "u2" } });
  await session().restore();
  expect(session().user?.id).toBe("u1");
});

it("sends the token and never a cookie", async () => {
  await signIn();
  await authorized("/api/v1/thing");
  expect(platform.calls.at(-1)).toMatchObject({ token: "access-1", credentials: "omit" });
});

it("renews once for requests that need it together, and keeps the new pair", async () => {
  await signIn(0);
  await Promise.all([authorized("/api/v1/thing"), authorized("/api/v1/thing")]);
  // Two renewals with one token would look like theft and end the session.
  expect(renewals()).toEqual([expect.objectContaining({ token: "refresh-1" })]);
  expect(vault.get("session.refresh")).toBe("refresh-2");
  expect(platform.calls.at(-1)?.token).toBe("access-2");
});

it("ends when the platform says it is over", async () => {
  await signIn();
  platform.answers["/auth/session"] = () => 401;
  platform.answers["/auth/app/refresh"] = () => 401;
  await session().restore();
  expect(session().status).toBe("signedOut");
  expect(vault.size).toBe(0);
});

it("does not sign anyone out because the platform is down", async () => {
  await signIn(0);
  platform.answers["/auth/app/refresh"] = () => 503;
  await expect(authorized("/api/v1/thing")).rejects.toThrow("503");
  expect(session().status).toBe("signedIn");
  expect(vault.get("session.refresh")).toBe("refresh-1");
});

it("signs out here at once and tells the platform", async () => {
  await signIn();
  await session().leave();
  expect(session()).toMatchObject({ status: "signedOut", user: null });
  expect(vault.size).toBe(0);
  expect(platform.calls.at(-1)).toMatchObject({ path: "/auth/logout", token: "refresh-1" });
});

it("signs out without a network too", async () => {
  await signIn();
  platform.offline = true;
  await session().leave();
  expect(session().status).toBe("signedOut");
});

it("does not come back when a renewal lands after the sign-out", async () => {
  await signIn(0);
  const late = authorized("/api/v1/thing").catch(() => "refused");
  await session().leave();
  expect(await late).toBe("refused");
  expect(session().status).toBe("signedOut");
  expect(vault.size).toBe(0);
});

it("asks again when the vault holds something it cannot read", async () => {
  vault.set("session.refresh", "x").set("session.rest", "{ broken");
  await session().restore();
  expect(session().status).toBe("signedOut");
});

it("says which app and phone it is, in the shape the platform reads", async () => {
  await signIn();
  await authorized("/api/v1/thing");
  expect(platform.calls.at(-1)?.agent).toMatch(/^magenticX\/[\w.+-]+ \([^;()]+; [^;()]+\)$/);
});
