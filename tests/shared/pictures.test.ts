/** Small pictures: many places may show the same one, and it is brought once. */
import { renderHook, waitFor } from "@testing-library/react-native";

import { useSmallPicture } from "@/shared/files";

const mockAuthorized = jest.fn((path: string) =>
  path.includes("none") ? Promise.reject(new Error("404")) : Promise.resolve(path),
);
jest.mock("@/shared/session", () => ({
  asAddress: (answer: string) => Promise.resolve(`data:${answer}`),
  authorized: (path: string) => mockAuthorized(path),
  download: jest.fn(),
  useSession: { getState: () => ({ user: { id: "u1" } }) },
}));

beforeEach(() => mockAuthorized.mockClear());

it("asks once for a picture that is shown in several places", async () => {
  const { result } = await renderHook(() => [
    useSmallPicture("/icon?host=github.com"),
    useSmallPicture("/icon?host=github.com"),
  ]);
  const address = "data:/icon?host=github.com";
  await waitFor(() => expect(result.current).toEqual([address, address]));
  expect(mockAuthorized).toHaveBeenCalledTimes(1);
});

it("says when there is none, and asks again the next time", async () => {
  const first = await renderHook(() => useSmallPicture("/icon?host=none.com"));
  await waitFor(() => expect(first.result.current).toBeNull());
  await renderHook(() => useSmallPicture("/icon?host=none.com"));
  await waitFor(() => expect(mockAuthorized).toHaveBeenCalledTimes(2));
});
