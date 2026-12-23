/** The character's picture and its living one: which of the two is seen, and when. */
import { act, render, screen } from "@testing-library/react-native";
import type { ComponentProps } from "react";
import { getAnimatedStyle } from "react-native-reanimated";
import type { WebView } from "react-native-webview";

import { CHARACTERS, PLAIN } from "@/features/avatar/characters";
import { AvatarStage } from "@/features/avatar/components/AvatarStage";
import { pictureAt, pointsPerUnit } from "@/features/avatar/standing";

type PageProps = ComponentProps<typeof WebView>;
/** The page, as the phone holds it. */
const mockPage = { props: null as PageProps | null, made: 0 };
jest.mock("react-native-webview", () => {
  const { useEffect } = jest.requireActual<typeof import("react")>("react");
  return {
    WebView: (props: PageProps) => {
      useEffect(() => {
        mockPage.props = props;
      });
      useEffect(() => {
        mockPage.made += 1;
        return () => void (mockPage.props = null);
      }, []);
      return null;
    },
  };
});
jest.mock("@/features/avatar/stageFiles", () => ({ readPage: async () => "<html></html>" }));

const character = CHARACTERS[0]!;
const says = (type: string) =>
  act(async () =>
    mockPage.props?.onMessage?.({
      nativeEvent: { data: JSON.stringify({ type }) },
    } as Parameters<NonNullable<PageProps["onMessage"]>>[0]),
  );
const ends = () =>
  act(async () =>
    mockPage.props?.onRenderProcessGone?.(
      {} as Parameters<NonNullable<PageProps["onRenderProcessGone"]>>[0],
    ),
  );
/** TypeScript reads Reanimated's web types, where this takes and gives nothing. */
const styleOf = getAnimatedStyle as unknown as (part: unknown) => { opacity: number };
/** How much of the picture is seen, once a fade is over. */
const expectPicture = async (opacity: 0 | 1) => {
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(styleOf(screen.getByTestId("avatar-picture")).opacity).toBe(opacity);
};

beforeEach(async () => {
  jest.useFakeTimers();
  mockPage.made = 0;
  await render(
    <AvatarStage
      {...{ character, look: PLAIN, state: "idle", dark: false, top: 260, bottom: 200 }}
      {...{ running: true, choosing: false, onTap: () => undefined }}
    />,
  );
});
afterEach(() => jest.useRealTimers());

it("shows the picture until the first frame is drawn", async () => {
  await says("ready");
  await expectPicture(1);
  await says("shown");
  await expectPicture(0);
});

it("gives the ended page a new one once, and stays with the picture after that", async () => {
  await says("shown");
  await ends();
  expect(mockPage.made).toBe(2);
  await expectPicture(1);
  await ends();
  expect(mockPage.props).toBeNull();
  expect(mockPage.made).toBe(2);
});

it("stands the picture on the stage's own line, inside the screen", () => {
  const phone = { width: 411, height: 870 };
  const frame = { top: 260, bottom: 200 };
  const { width, left, bottom } = pictureAt(phone, frame);
  expect(left).toBeCloseTo((phone.width - width) / 2);
  expect(width).toBeLessThan(phone.width);
  expect(bottom).toBeLessThan(frame.bottom);
  expect(bottom).toBeGreaterThan(frame.bottom - pointsPerUnit(phone, frame) / 2);
});
