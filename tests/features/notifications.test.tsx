/** What a person sees of the notifications: the offer after a message, and their page in the settings. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";

import { OfferSheet } from "@/features/notifications/components/OfferSheet";
import { SettingsSheet } from "@/features/settings/components/SettingsSheet";
import { showLanguage, startI18n } from "@/shared/i18n";
import { usePreferences } from "@/shared/preferences";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { usePanels } from "@/shared/ui/panels";
import { useWorkspace } from "@/shared/workspace";

import { phone } from "../phone";
import { answer, platform } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
// The tests pass for Expo Go, which has no messages from outside.
jest.mock("expo", () => ({ ...jest.requireActual("expo"), isRunningInExpoGo: () => false }));
jest.mock("expo-notifications", () => jest.requireActual("../phone").notifications);

const ALL = { answers: true, questions: true, schedules: true, workflows: true };
type Known = typeof ALL & { available: boolean; phones: object[] };
let known: Known | 404;
const PATH = "/notifications/u1";
const sent = (method: string) => platform.calls.filter((call) => call.method === method);

beforeEach(async () => {
  Platform.OS = "android";
  startI18n();
  await showLanguage("en");
  phone.reset();
  known = { available: true, ...ALL, phones: [{ device: "Pixel 9", system: "Android 16" }] };
  platform.reset({
    [PATH]: ({ method, body }) =>
      method === "PUT" && known !== 404 ? (known = { ...known, ...(body as object) }) : known,
    [`${PATH}/device`]: () => ({}),
  });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
});
afterEach(async () => {
  await act(async () => usePanels.getState().closeAll());
  await act(async () => useWorkspace.getState().forget());
});

const press = async (name: string, role: "button" | "switch" = "button") => {
  await fireEvent.press(await screen.findByRole(role, { name }));
  await act(async () => {});
};
async function openSettings() {
  usePanels.getState().openSheet("settings");
  await render(<SettingsSheet account={{ name: "Maria", provider: "x" }} onSignOut={jest.fn()} />);
  await act(async () => {});
}

describe("the settings", () => {
  const kind = (name: string) => screen.getByRole("switch", { name });

  it("show the phones that are told, and a switch for each kind of news", async () => {
    await openSettings();
    await press("Notifications");
    expect(screen.getByText("Pixel 9")).toBeTruthy();
    expect(screen.queryByText("Open settings")).toBeNull();
    expect(screen.getAllByRole("switch")).toHaveLength(4);
    await press("Questions and approvals", "switch");
    expect(sent("PUT").map(({ body }) => body)).toEqual([{ questions: false }]);
    expect(kind("Questions and approvals")).not.toBeChecked();
    expect(kind("Finished answers")).toBeChecked();
  });

  it("take back only the switch the platform refused", async () => {
    await openSettings();
    await press("Notifications");
    await press("Schedules", "switch");
    platform.offline = true;
    await press("Finished answers", "switch");
    expect(kind("Finished answers")).toBeChecked();
    expect(kind("Schedules")).not.toBeChecked();
  });

  it("do not ask for this phone's permission when nothing is to be told", async () => {
    phone.granted = phone.canAskAgain = false;
    known = { ...(known as Known), answers: false, questions: false, schedules: false };
    await openSettings();
    await press("Notifications");
    expect(screen.getByText("Open settings")).toBeTruthy();
    await press("Workflows", "switch");
    expect(screen.queryByText("Open settings")).toBeNull();
  });

  it("lead to Android's settings when it keeps them off", async () => {
    phone.granted = phone.canAskAgain = false;
    const opened = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    await openSettings();
    await press("Notifications");
    await press("Open settings");
    expect(opened).toHaveBeenCalled();
    expect(phone.asked).toBe(0);
  });

  it("have Android ask when it has not yet, and bring the phone into the list", async () => {
    phone.granted = false;
    known = { available: true, ...ALL, phones: [] };
    await openSettings();
    await press("Notifications");
    known = { ...known, phones: [{ device: "Pixel 9", system: null }] };
    await press("Allow notifications");
    expect(await screen.findByText("Pixel 9")).toBeTruthy();
    expect(screen.queryByText("Allow notifications")).toBeNull();
  });

  it("say so where the platform cannot send any, and nothing where it does not know them", async () => {
    known = { available: false, ...ALL, phones: [] };
    await openSettings();
    await press("Notifications");
    expect(screen.getByText("Notifications are not set up here yet.")).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("have no line for them on a platform without them", async () => {
    known = 404;
    await openSettings();
    expect(screen.queryByRole("button", { name: "Notifications" })).toBeNull();
  });
});

describe("the offer", () => {
  const waiting = { id: "r1", role: "assistant", running: true };
  const ask = () =>
    useWorkspace.setState({
      front: "bill",
      conversations: { bill: { id: "bill", messages: [waiting] } } as never,
    });
  const later = () => act(async () => void (await jest.advanceTimersByTimeAsync(1500)));

  beforeEach(() => {
    jest.useFakeTimers();
    phone.granted = false;
    usePreferences.setState({ offeredNotifications: false });
  });
  afterEach(() => jest.useRealTimers());

  it("comes once, while an answer is awaited, and only a yes makes Android ask", async () => {
    await render(<OfferSheet />);
    await later();
    expect(usePanels.getState().sheet).toBeNull();
    await act(async () => ask());
    await later();
    expect(usePanels.getState().sheet).toBe("notify");
    expect(phone.asked).toBe(0);
    await press("Yes, notify me");
    expect(phone.asked).toBe(1);
    await act(async () => useWorkspace.getState().forget());
    await act(async () => ask());
    await later();
    expect(usePanels.getState().sheet).toBeNull();
  });

  it("does not come over something else, nor when there is nothing to offer", async () => {
    await render(<OfferSheet />);
    usePanels.getState().openSheet("agents");
    await act(async () => ask());
    await later();
    expect(usePanels.getState().sheet).toBe("agents");
    expect(usePreferences.getState().offeredNotifications).toBe(false);
    await act(async () => useWorkspace.getState().forget());
    usePanels.getState().closeAll();
    const none = { answers: false, questions: false, schedules: false, workflows: false };
    for (const nothing of [404 as const, { ...(known as Known), ...none }]) {
      known = nothing;
      await act(async () => ask());
      await later();
      expect(usePanels.getState().sheet).toBeNull();
      await act(async () => useWorkspace.getState().forget());
    }
  });
});
