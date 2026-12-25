/** The demo on the screens: its way in, and its way to an account. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { signInWith } from "@/features/auth/api";
import { AccountSheet } from "@/features/auth/components/AccountSheet";
import { SignInScreen } from "@/features/auth/components/SignInScreen";
import { askForAccount, startDemo } from "@/shared/demo";
import { startI18n } from "@/shared/i18n";
import { useSession } from "@/shared/session";
import { useDockStore } from "@/shared/ui/dock/dockStore";
import { usePanels } from "@/shared/ui/panels";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
jest.mock("@/shared/config/env", () => ({
  readEnv: () => ({ apiUrl: "https://agents.magenticx.com", demo: true }),
}));
const mockDismiss = jest.fn();
jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  useRouter: () => ({ dismissTo: mockDismiss }),
}));
jest.mock("@/features/auth/api", () => ({ signInWith: jest.fn(), resumeSignIn: () => null }));
const signIn = jest.mocked(signInWith);

beforeEach(() => {
  jest.useFakeTimers();
  startI18n();
  useSession.setState({ status: "signedOut", guest: false });
});
afterEach(() => jest.useRealTimers());

it("lets a guest in with the same welcome", async () => {
  await render(<SignInScreen />);
  await fireEvent.press(screen.getByRole("button", { name: "Try it without an account" }));
  expect(useDockStore.getState().config?.pet.state).toBe("happy");
  expect(screen.getByText("Look around. You need no account.")).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(1500));
  expect(useSession.getState()).toMatchObject({ status: "signedIn", guest: true });
  expect(signIn).not.toHaveBeenCalled();
});

it("goes from the sheet to a real sign-in, or back to the demo", async () => {
  startDemo();
  const open = jest.fn();
  useSession.setState({ open });
  await render(<AccountSheet />);
  await act(async () => askForAccount());
  expect(screen.getByRole("header", { name: "Sign in to ask your own" })).toBeTruthy();

  signIn.mockResolvedValue("offline");
  await fireEvent.press(screen.getByRole("button", { name: "Microsoft" }));
  expect(screen.getByText("No internet connection")).toBeTruthy();
  expect(open).not.toHaveBeenCalled();

  signIn.mockResolvedValue("signedIn");
  await fireEvent.press(screen.getByRole("button", { name: "Oracle" }));
  expect(open).toHaveBeenCalledTimes(1);
  expect(mockDismiss).toHaveBeenCalledWith("/");
  expect(usePanels.getState().sheet).toBeNull();
});
