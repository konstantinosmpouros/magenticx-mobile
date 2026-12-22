/** Signing in: what each answer of the browser does. */
import { act, render, screen } from "@testing-library/react-native";

import { signInWith } from "@/features/auth/api";
import { SignInScreen } from "@/features/auth/components/SignInScreen";
import { useSession } from "@/features/auth/hooks/useSession";
import { startI18n } from "@/shared/i18n";
import { useDockStore } from "@/shared/ui/dock/dockStore";

jest.mock("expo-router", () => ({ useIsFocused: () => true }));
jest.mock("@/features/auth/api", () => ({ signInWith: jest.fn() }));
const answer = jest.mocked(signInWith);

beforeEach(() => {
  jest.useFakeTimers();
  startI18n();
  useSession.getState().leave();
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
  await act(async () => jest.advanceTimersByTime(1500));
  expect(useSession.getState().signedIn).toBe(true);
});

it("asks nobody twice while the browser is open", async () => {
  answer.mockReturnValue(new Promise(() => undefined));
  await signIn();
  expect(dock()?.actions).toBeUndefined();
});

it("goes back quietly when the browser is closed", async () => {
  answer.mockResolvedValue("cancelled");
  await signIn();
  expect(screen.getByRole("header", { name: "Sign in to magenticX" })).toBeTruthy();
});

it.each([
  ["denied", "This account has no access"],
  ["offline", "No internet connection"],
] as const)("explains %s and offers both ways again", async (result, title) => {
  answer.mockResolvedValue(result);
  await signIn();
  expect(screen.getByRole("header", { name: title })).toBeTruthy();
  expect(dock()?.actions).toBeDefined();
  expect(dock()?.pet.state).toBe("sad");
  await act(async () => jest.advanceTimersByTime(5000));
  expect(useSession.getState().signedIn).toBe(false);
});

it("treats a crash on the way as a failure, never as a yes", async () => {
  answer.mockRejectedValue(new Error("boom"));
  await signIn();
  expect(screen.getByRole("header", { name: "Sign-in was not completed" })).toBeTruthy();
  expect(useSession.getState().signedIn).toBe(false);
});
