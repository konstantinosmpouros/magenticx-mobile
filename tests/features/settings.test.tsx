/** The settings: what is chosen takes effect, and survives a restart. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Keyboard, Text } from "react-native";

import { SettingsSheet } from "@/features/settings/components/SettingsSheet";
import { languageFor, startI18n } from "@/shared/i18n";
import { usePreferences } from "@/shared/preferences";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useTheme } from "@/shared/theme/useTheme";
import { usePanels } from "@/shared/ui/panels";

import { answer, platform } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
const mockOpened = jest.fn(async (_url: string) => ({ type: "opened" }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: (url: string) => mockOpened(url) }));

const DAY = 86_400_000;
const from = (days: number) => new Date(Date.now() + days * DAY).toISOString();
const link = (id: string, more = {}) => ({
  ...{ id, token: id, shareUrl: `/share/${id}`, conversationId: `c-${id}`, messageId: null },
  ...{ shareMode: "full", title: `Title ${id}`, isActive: true, status: "active" },
  ...{ createdAt: from(-1), expiresAt: from(29) },
  ...more,
});
const provider = (id: string, name: string, state: string) => ({
  ...{ id, name, kind: "builtin", needsKey: true, state, modelCount: 12 },
});
const CHOSEN = {
  ...{ suggestionsEnabled: false, showMessageTokenUsage: true, searchPastConvs: false },
  ...{ useMemory: true, personality: "default", voiceModeVoice: "marin" },
  customInstructions: { enabled: false, nickname: "", occupation: "Baker", traits: "", about: "" },
};
let kept: Record<string, unknown> = CHOSEN;
const asked = (path: string, method = "GET") =>
  platform.calls.filter((call) => call.path === path && call.method === method);

beforeEach(async () => {
  startI18n();
  mockOpened.mockClear();
  kept = CHOSEN;
  platform.reset({
    "/preferences/u1": ({ method, body }) =>
      method === "PUT" ? (kept = body as object as never) : kept,
    "/providers/u1": () => ({
      providers: [
        provider("openai", "OpenAI", "active"),
        provider("google", "Google", "inactive"),
        provider("xai", "xAI", "not_configured"),
      ],
    }),
    "/providers/u1/embedding-model": () => ({
      ...{ spec: null, provider: null, state: "unset", pendingMessages: 0, providers: [] },
    }),
    "/conversations/u1/shares/months": () => ({
      ...{ activeTotal: 1, active: [{ month: "2026-12", count: 1 }] },
      ...{ endedTotal: 1, ended: [{ month: "2026-12", count: 1 }] },
    }),
    "/conversations/u1/shares": ({ query }) =>
      query.includes("state=active") ? [link("a")] : [link("b", { status: "revoked" })],
    "/preferences/u1/auto-archive": ({ method, body }) =>
      method === "PUT" ? body : { autoArchiveMonths: 1 },
    "/export/u1/status": () => ({ enabled: true, availableAt: null, cooldownMinutes: 10_080 }),
    "/auth/session": () => ({
      user: {
        ...{ id: "u1", username: "maria", displayName: "Maria Lekka", email: "maria@example.com" },
        ...{ createdAt: from(-100), lastLoginAt: from(0) },
      },
    }),
    "/auth/identities": () => ({
      methods: [
        { id: null, provider: "ms", label: "Microsoft", brand: "microsoft", primary: true },
      ],
      linkable: [{ id: "oci", label: "Oracle", brand: "oracle" }],
      maxLinked: 3,
    }),
  });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
});
afterEach(async () => {
  await act(async () => usePanels.getState().closeAll());
});

/** The settings, open at the page these lines lead to. */
async function openAt(...lines: string[]) {
  usePanels.getState().openSheet("settings");
  await render(
    <SettingsSheet account={{ name: "Maria Lekka", provider: "x" }} onSignOut={jest.fn()} />,
  );
  for (const name of lines) await press(name);
}
const press = async (
  name: string | RegExp,
  role: "button" | "radio" | "switch" | "tab" = "button",
) => {
  await fireEvent.press(await screen.findByRole(role, { name }));
  await act(async () => {});
};

function Mode() {
  return <Text testID="mode">{useTheme().mode}</Text>;
}

it("changes the theme at once, keeps it on the phone, and signs out", async () => {
  usePanels.getState().openSheet("settings");
  const onSignOut = jest.fn();
  await render(
    <>
      <Mode />
      <SettingsSheet account={{ name: "Maria Lekka", provider: "Oracle" }} onSignOut={onSignOut} />
    </>,
  );
  expect(screen.getByText("Maria Lekka")).toBeTruthy();
  expect(screen.getByText("Signed in with Oracle")).toBeTruthy();
  expect(screen.queryByRole("radio")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Theme" }));
  await fireEvent.press(screen.getByRole("radio", { name: "Dark" }));
  // Chosen, so the line closes and says it.
  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.getByText("Dark")).toBeTruthy();
  expect(screen.getByTestId("mode", { includeHiddenElements: true })).toHaveTextContent("dark");
  await act(async () => {});
  const kept = JSON.parse((await AsyncStorage.getItem("preferences")) ?? "{}");
  expect(kept.state).toMatchObject({ theme: "dark" });
  await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
  expect(onSignOut).toHaveBeenCalled();
  await act(async () => usePreferences.getState().change({ theme: "system" }));
});

it("says how things stand on its first page", async () => {
  await openAt();
  await waitFor(() => expect(screen.getByText("Marin")).toBeTruthy());
  expect(screen.getByText("1 on")).toBeTruthy();
  expect(screen.getByText("1")).toBeTruthy();
});

it("changes one preference and leaves the others as the platform has them", async () => {
  await openAt("Personalization");
  // Changed on the computer after this page was brought.
  await screen.findByRole("switch", { name: "Agent memory" });
  kept = { ...CHOSEN, personality: "nerdy" };
  await press("Agent memory", "switch");
  await waitFor(() => expect(asked("/preferences/u1", "PUT")).toHaveLength(1));
  expect(asked("/preferences/u1", "PUT")[0].body).toMatchObject({
    ...{ useMemory: false, personality: "nerdy", suggestionsEnabled: false },
    customInstructions: { occupation: "Baker" },
  });
});

it("takes a preference back when the platform refuses", async () => {
  await openAt("Personalization");
  await screen.findByRole("switch", { name: "Agent memory" });
  platform.answers["/preferences/u1"] = ({ method }) => (method === "PUT" ? 500 : kept);
  await press("Agent memory", "switch");
  await waitFor(() => expect(screen.getByRole("switch", { name: "Agent memory" })).toBeChecked());
  expect(asked("/preferences/u1", "PUT")).toHaveLength(1);
});

it("does not promise a search that has no model to run on", async () => {
  await openAt("Personalization");
  await waitFor(() => expect(screen.getByText("Needs OpenAI or Google turned on")).toBeTruthy());
  await press("Reference chat history", "switch");
  expect(asked("/preferences/u1", "PUT")).toHaveLength(0);
});

it("saves the person's instructions together", async () => {
  await openAt("Personalization", "Your instructions");
  await press("Apply to new messages", "switch");
  await fireEvent.changeText(screen.getByLabelText("What should the agents call you?"), "Mary");
  await press("Save");
  await waitFor(() => expect(asked("/preferences/u1", "PUT")).toHaveLength(1));
  expect((kept as typeof CHOSEN).customInstructions).toMatchObject({
    ...{ enabled: true, nickname: "Mary", occupation: "Baker" },
  });
  expect(await screen.findByText("Style")).toBeTruthy();
});

it("chooses a voice for every device", async () => {
  await openAt("Voice");
  await press("Cedar", "radio");
  await waitFor(() => expect(kept.voiceModeVoice).toBe("cedar"));
  expect(screen.getByRole("radio", { name: "Cedar" })).toBeChecked();
});

it("switches a provider, and leaves its key to the browser", async () => {
  platform.answers["/providers/u1/google"] = () => provider("google", "Google", "active");
  await openAt("Providers");
  await press("Use its models: Google", "switch");
  expect(asked("/providers/u1/google", "PATCH")[0].body).toEqual({ enabled: true });
  expect(screen.getByRole("switch", { name: "Use its models: Google" })).toBeChecked();
  await press("Connect");
  await press("Open magenticX");
  expect(mockOpened).toHaveBeenCalledWith("http://localhost:8050");
});

it("ends a shared link only after asking", async () => {
  const path = "/conversations/u1/c-a/share/a";
  platform.answers[path] = () => {
    platform.answers["/conversations/u1/shares"] = ({ query }) =>
      query.includes("state=active") ? [] : ["a", "b"].map((id) => link(id, { status: "revoked" }));
    platform.answers["/conversations/u1/shares/months"] = () => ({
      ...{ activeTotal: 0, active: [] },
      ...{ endedTotal: 2, ended: [{ month: "2026-12", count: 2 }] },
    });
    return {};
  };
  await openAt("Shared links");
  await press("Ended 1", "tab");
  expect(await screen.findByText("The whole conversation · you ended it")).toBeTruthy();
  await press("Working 1", "tab");
  await press("Title a");
  expect(screen.getByText("localhost:8050/share/a")).toBeTruthy();
  await press("End the link");
  expect(asked(path, "DELETE")).toHaveLength(0);
  await press("End it");
  expect(asked(path, "DELETE")).toHaveLength(1);
  expect(await screen.findByText("No link is working now.")).toBeTruthy();
  await press("Ended 2", "tab");
  await waitFor(() =>
    expect(screen.getAllByText("The whole conversation · you ended it")).toHaveLength(2),
  );
});

/** What was put away: 45 in the newest month, one in the one before. */
function putAway() {
  const row = (id: string, title: string) => ({
    ...{ id, title, isPrivate: false, isArchived: true, archivedAt: "2026-12-10T10:00:00Z" },
    ...{ created_at: from(-9), updated_at: from(-9) },
    agent: { id: "a1", name: "Omni", description: "", icon: "bot", isActive: true },
  });
  const all = Array.from({ length: 45 }, (_, at) => row(`n${at}`, `New ${at}`));
  platform.answers["/conversations/u1/archived/months"] = ({ query }) =>
    query.includes("q=")
      ? { total: 1, months: [{ month: "2026-11", count: 1 }] }
      : {
          total: all.length + 1,
          months: [
            { month: "2026-12", count: all.length },
            { month: "2026-11", count: 1 },
          ],
        };
  platform.answers["/conversations/u1/archived"] = ({ query }) => {
    const page = Number(/page=(\d+)/.exec(query)?.[1]);
    const items = query.includes("2026-12") ? all.slice((page - 1) * 20, page * 20) : [];
    return { items: query.includes("2026-11") ? [row("old", "Old one")] : items };
  };
  return all;
}

it("brings what was put away month by month, twenty at a time", async () => {
  const all = putAway();
  await openAt("Archived");
  expect(await screen.findByText("New 19")).toBeTruthy();
  expect(screen.queryByText("New 20")).toBeNull();
  // The older month is only a line, and nothing was asked for it.
  expect(screen.getByRole("button", { name: "November 2026, 1" })).toBeCollapsed();
  expect(asked("/conversations/u1/archived")).toHaveLength(1);
  await press("Show more");
  await press("Show more");
  expect(await screen.findByText("New 44")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();

  platform.answers["/conversations/u1/n0/unarchive"] = () => {
    const [first] = all.splice(0, 1);
    return { ...first, isArchived: false };
  };
  await press("Unarchive: New 0");
  await waitFor(() => expect(screen.queryByText("New 0")).toBeNull());
  expect(await screen.findByRole("button", { name: "December 2026, 44" })).toBeTruthy();
});

it("looks for a title in every month", async () => {
  putAway();
  await openAt("Archived");
  const field = await screen.findByLabelText("Search archived conversations");
  await fireEvent.changeText(field, "Old");
  expect(await screen.findByText("Old one")).toBeTruthy();
  expect(screen.queryByText("New 0")).toBeNull();
  // What happens by itself is not something to find.
  expect(screen.queryByText("Automatically")).toBeNull();
});

it("changes when a conversation is put away by itself, and takes it back when refused", async () => {
  const path = "/preferences/u1/auto-archive";
  putAway();
  await openAt("Archived", "Automatically");
  await press("After 3 months", "radio");
  expect(asked(path, "PUT")[0].body).toEqual({ autoArchiveMonths: 3 });
  expect(await screen.findByText("3 months")).toBeTruthy();
  platform.answers[path] = ({ method }) => (method === "PUT" ? 500 : { autoArchiveMonths: 3 });
  await press("Automatically");
  await press("Never", "radio");
  expect(await screen.findByText("3 months")).toBeTruthy();
});

it("leads to how everything works", async () => {
  await openAt("Help");
  await fireEvent.press(await screen.findByRole("link", { name: /How magenticX works/ }));
  expect(mockOpened).toHaveBeenLastCalledWith(expect.stringMatching(/\/docs$/));
});

it("waits with an export while the platform asks for it", async () => {
  platform.answers["/export/u1/status"] = () => ({
    ...{ enabled: true, availableAt: from(3), cooldownMinutes: 10_080 },
  });
  await openAt("Export data");
  expect(await screen.findByText(/One export a week\. Again from/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Everything" })).toBeDisabled();
});

it("changes the name everywhere in the app", async () => {
  platform.answers["/account/u1/profile"] = ({ body }) => ({
    ...{ id: "u1", username: "maria", ...(body as object) },
  });
  await openAt("Account", "Name");
  await fireEvent.changeText(await screen.findByLabelText("Name"), "Mary");
  await press("Save");
  expect(useSession.getState().user?.displayName).toBe("Mary");
});

it("signs out everywhere, this phone too, and stays in when it did not work", async () => {
  const path = "/auth/sessions/revoke-all";
  platform.answers[path] = () => 500;
  await openAt("Security", "Sign out everywhere");
  expect(asked(path, "POST")).toHaveLength(0);
  await press("Sign me out everywhere");
  expect(useSession.getState().status).toBe("signedIn");
  platform.answers[path] = () => ({});
  await press("Sign out everywhere");
  await press("Sign me out everywhere");
  await waitFor(() => expect(useSession.getState().status).toBe("signedOut"));
});

it("lists where the account is signed in, and signs one place out", async () => {
  const device = (id: string, more: object) => ({
    ...{ id, kind: "web", device: null, system: null, browser: null, current: false },
    ...{ createdAt: from(-3), lastSeenAt: from(-1) },
    ...more,
  });
  platform.answers["/auth/sessions"] = () => ({
    sessions: [
      device("s1", { kind: "app", device: "Pixel 8", system: "Android 16", current: true }),
      device("s2", { browser: "Chrome", system: "Windows" }),
      device("s3", {}),
    ],
  });
  platform.answers["/auth/sessions/s2"] = () => 500;
  await openAt("Security");
  expect(await screen.findByText("Pixel 8")).toBeTruthy();
  expect(screen.getByText("This device")).toBeTruthy();
  expect(screen.getByText("A browser")).toBeTruthy();
  // This phone has no such button: it leaves by signing out.
  expect(screen.getAllByText("Sign out")).toHaveLength(2);

  const signOutChrome = async () => {
    await fireEvent.press(screen.getAllByText("Sign out")[0]!);
    await press("Sign it out");
  };
  await signOutChrome();
  await waitFor(() => expect(asked("/auth/sessions/s2", "DELETE")).toHaveLength(1));
  expect(screen.getByText("Chrome on Windows")).toBeTruthy();
  // Gone already counts as done.
  platform.answers["/auth/sessions/s2"] = () => 404;
  await signOutChrome();
  await waitFor(() => expect(screen.queryByText("Chrome on Windows")).toBeNull());
});

it("still signs out everywhere on a platform that does not list the devices", async () => {
  platform.answers["/auth/sessions"] = () => 404;
  await openAt("Security");
  await waitFor(() => expect(asked("/auth/sessions")).not.toHaveLength(0));
  expect(screen.getByText("Sign out everywhere")).toBeTruthy();
});

it("leads to the terms and the privacy policy, and says which version this is", async () => {
  await openAt("Help");
  for (const [name, page] of [
    ["Terms & Conditions", "terms"],
    ["Privacy Policy", "privacy"],
  ]) {
    await fireEvent.press(screen.getByRole("link", { name }));
    expect(mockOpened).toHaveBeenLastCalledWith(
      expect.stringMatching(new RegExp(`^http.*/${page}$`)),
    );
  }
  expect(screen.getByText("Version")).toBeTruthy();
});

it("shows the chosen language, and ignores one the app does not speak", () => {
  expect(languageFor("el")).toBe("el");
  expect(languageFor("xx")).toBe(languageFor(null));
});

it("still opens when what was kept on the phone cannot be read", async () => {
  await AsyncStorage.setItem("preferences", "{ broken");
  await usePreferences.persist.rehydrate();
  expect(usePreferences.persist.hasHydrated()).toBe(true);
});

it("puts the keyboard away before a panel covers what it writes in", () => {
  const dismiss = jest.spyOn(Keyboard, "dismiss");
  usePanels.getState().openMenu();
  usePanels.getState().openSheet("settings");
  usePanels.getState().closeAll();
  expect(dismiss).toHaveBeenCalledTimes(3);
});
