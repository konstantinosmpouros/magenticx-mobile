/** What a person sees of the notifications: the offer after a message, and their page in the settings. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";

import { OfferSheet } from "@/features/notifications/components/OfferSheet";
import { notifications } from "@/features/settings/notifications";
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

type Known = { available: boolean; push: boolean; phones: object[]; [kind: string]: unknown };
let known: Known | 404;
const PATH = "/notifications/u1";
const sent = (method: string) => platform.calls.filter((call) => call.method === method);

beforeEach(async () => {
  Platform.OS = "android";
  startI18n();
  await showLanguage("en");
  phone.reset();
  known = { available: true, push: true, phones: [{ device: "Pixel 9", system: "Android 16" }] };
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

const press = async (name: string, role: "button" | "switch" | "radio" = "button") => {
  await fireEvent.press(await screen.findByRole(role, { name }));
  await act(async () => {});
};
async function openSettings() {
  usePanels.getState().openSheet("settings");
  await render(<SettingsSheet account={{ name: "Maria", provider: "x" }} onSignOut={jest.fn()} />);
  await act(async () => {});
}

describe("the settings", () => {
  it("show the phones that are told, and switch them all off", async () => {
    await openSettings();
    await press("Notifications");
    expect(screen.getByText("Pixel 9")).toBeTruthy();
    expect(screen.queryByText("Open settings")).toBeNull();
    await press("On your phone", "switch");
    expect(sent("PUT").map(({ body }) => body)).toEqual([{ push: false }]);
    expect(screen.getByRole("switch")).not.toBeChecked();
  });

  it("take the switch back when the platform refuses", async () => {
    await openSettings();
    await press("Notifications");
    platform.offline = true;
    await press("On your phone", "switch");
    expect(screen.getByRole("switch")).toBeChecked();
  });

  it("let each kind be chosen on its own, and one refused goes back alone", async () => {
    known = { ...(known as Known), answers: "all", schedules: "all", workflows: "never" };
    await openSettings();
    await press("Notifications");
    await press("Schedules");
    await press("Only if it needs me", "radio");
    expect(sent("PUT").map(({ body }) => body)).toEqual([{ schedules: "needs_me" }]);
    const now = (name: string) => screen.getByRole("button", { name }).props.accessibilityValue;
    expect(now("Schedules")).toEqual({ text: "Only if it needs me" });
    platform.offline = true;
    await press("Answers");
    await press("Never", "radio");
    expect(now("Answers")).toEqual({ text: "Always" });
    expect(now("Schedules")).toEqual({ text: "Only if it needs me" });
  });

  it("have no kinds to choose while all is off, or on a platform that knows none", async () => {
    await openSettings();
    await press("Notifications");
    expect(screen.queryByText("What you are told")).toBeNull();
    known = { ...(known as Known), answers: "all", schedules: "all", workflows: "all" };
    await act(async () => notifications.bring());
    expect(screen.getByText("What you are told")).toBeTruthy();
    await press("On your phone", "switch");
    expect(screen.queryByText("What you are told")).toBeNull();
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
    known = { available: true, push: true, phones: [] };
    await openSettings();
    await press("Notifications");
    known = { ...known, phones: [{ device: "Pixel 9", system: null }] };
    await press("Allow notifications");
    expect(await screen.findByText("Pixel 9")).toBeTruthy();
    expect(screen.queryByText("Allow notifications")).toBeNull();
  });

  it("say so where the platform cannot send any, and nothing where it does not know them", async () => {
    known = { available: false, push: true, phones: [] };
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
    known = 404;
    await act(async () => ask());
    await later();
    expect(usePanels.getState().sheet).toBeNull();
  });
});
