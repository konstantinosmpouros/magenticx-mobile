/** Signing in: what each answer of the browser does. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { signInWith } from "@/features/auth/api";
import { SignInScreen } from "@/features/auth/components/SignInScreen";
import { startI18n } from "@/shared/i18n";
import { useSession } from "@/shared/session";
import { useDockStore } from "@/shared/ui/dock/dockStore";

jest.mock("expo-router", () => ({ useIsFocused: () => true }));
jest.mock("@/features/auth/api", () => ({ signInWith: jest.fn(), resumeSignIn: () => null }));
const mockOpened = jest.fn(async (_url: string) => ({ type: "opened" }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: (url: string) => mockOpened(url) }));
const open = jest.fn();
const answer = jest.mocked(signInWith);

beforeEach(() => {
  jest.useFakeTimers();
  startI18n();
  open.mockClear();
  answer.mockReset();
  useSession.setState({ status: "signedOut", open });
});
afterEach(() => jest.useRealTimers());

const dock = () => useDockStore.getState().config;
const signIn = async () => {
  await render(<SignInScreen />);
  await act(async () => dock()?.actions?.left.onPress());
};

it("plays until someone signs in, then lets them in", async () => {
  answer.mockResolvedValue("signedIn");
  await render(<SignInScreen />);
  expect(dock()?.shape).toBe("play");
  expect(dock()?.actions?.left.spoken).toBe("Sign in with Microsoft");
  await act(async () => dock()?.actions?.right.onPress());
  expect(answer).toHaveBeenLastCalledWith("oracle");
  expect(dock()?.pet.state).toBe("happy");
  await act(async () => jest.advanceTimersByTime(1000));
  // The two ways in come back as home's field before home is there.
  expect(dock()?.shape).toBe("field");
  expect(open).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(400));
  expect(open).toHaveBeenCalledTimes(1);
});

it("shows the terms and the privacy policy before anyone signs in", async () => {
  await render(<SignInScreen />);
  await fireEvent.press(screen.getByRole("link", { name: "Terms & Conditions" }));
  expect(mockOpened).toHaveBeenLastCalledWith(expect.stringMatching(/\/terms$/));
  await fireEvent.press(screen.getByRole("link", { name: "Privacy Policy" }));
  expect(mockOpened).toHaveBeenLastCalledWith(expect.stringMatching(/\/privacy$/));
});

it("asks nobody twice while the browser is open", async () => {
  answer.mockReturnValue(new Promise(() => undefined));
  await signIn();
  // The two buttons have sunk with their names on them, and a late tap does nothing.
  expect(dock()?.shape).toBe("away");
  await act(async () => dock()?.actions?.left.onPress());
  expect(answer).toHaveBeenCalledTimes(1);
});

it("goes back quietly when the browser is closed", async () => {
  answer.mockResolvedValue("cancelled");
  await signIn();
  expect(screen.getByRole("header", { name: "Sign in to magenticX" })).toBeTruthy();
});

it.each([
  ["denied", "This account has no access"],
  ["closing", "This account is being deleted"],
  ["failed", "Sign-in was not completed"],
  ["offline", "No internet connection"],
] as const)("explains %s and offers both ways again", async (result, title) => {
  answer.mockResolvedValue(result);
  await signIn();
  expect(screen.getByRole("header", { name: title })).toBeTruthy();
  expect(dock()?.actions).toBeDefined();
  expect(dock()?.pet.state).toBe("sad");
  await act(async () => jest.advanceTimersByTime(5000));
  expect(open).not.toHaveBeenCalled();
});

it("offers no way in without an account, unless the build has the demo", async () => {
  await render(<SignInScreen />);
  expect(screen.queryByRole("button", { name: "Try it without an account" })).toBeNull();
});
