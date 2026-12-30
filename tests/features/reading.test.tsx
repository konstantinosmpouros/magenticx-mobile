/** Long values of a request: a beginning on the request, the whole on a page of its own. */
import { fireEvent, render, screen } from "@testing-library/react-native";

import { ApprovalScreen } from "@/features/approvals/components/ApprovalScreen";
import { ReadScreen } from "@/features/approvals/components/ReadScreen";
import { beginningOf, rowsOf } from "@/features/approvals/reading";
import { startI18n } from "@/shared/i18n";
import { useWorkspace } from "@/shared/workspace";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }),
  useIsFocused: () => true,
}));

const LINES = Array.from({ length: 1000 }, (_, index) => `line ${index + 1};`);
const ask = (name: string, args: object) =>
  useWorkspace.setState({
    waiting: [
      {
        ...{ kind: "approval", id: "ask", conversationId: "c", runId: "r" },
        ...{ interruptId: "i", threadId: "t" },
        content: { value: { action_requests: [{ name, args }] } },
      },
    ],
  });

beforeEach(() => {
  jest.clearAllMocks();
  startI18n();
});

it("shows the beginning of a long file, says how long it is, and opens all of it", async () => {
  ask("write_file", { file_path: "/output/app.ts", content: LINES.join("\n") });
  await render(<ApprovalScreen requestId="ask" />);
  expect(screen.getByText(/line 1;/)).toBeTruthy();
  expect(screen.queryByText(/line 11;/)).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Show all 1000 lines" }));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: "/approvals/text",
    params: { id: "ask", at: 0, field: 1 },
  });
});

it("never shortens a command", async () => {
  ask("execute", { command: LINES.join("\n") });
  await render(<ApprovalScreen requestId="ask" />);
  expect(screen.getByText(/line 1000;/)).toBeTruthy();
});

it("reads the whole file line by line, and draws only the ones in view", async () => {
  ask("write_file", { file_path: "/output/app.ts", content: LINES.join("\n") });
  await render(<ReadScreen requestId="ask" at={0} field={1} />);
  expect(screen.getByText("line 1;")).toBeTruthy();
  expect(screen.queryByText("line 1000;")).toBeNull();
});

it("says so when the address leads to nothing", async () => {
  ask("write_file", { file_path: "/output/app.ts", content: "x" });
  await render(<ReadScreen requestId="ask" at={Number.NaN} field={7} />);
  expect(screen.getByRole("header", { name: /already been answered/ })).toBeTruthy();
});

it("keeps every letter of a file, however long its lines are", () => {
  const packed = `${"é".repeat(2500)}\n\nend\n`;
  const rows = rowsOf(packed);
  expect(rows.map(({ number }) => number)).toEqual([1, undefined, undefined, 2, 3]);
  expect(rows.map(({ text }) => text).join("")).toBe(`${"é".repeat(2500)}end`);
  expect(beginningOf({ kind: "prose", value: packed })).toMatchObject({ lines: 3 });
  expect(beginningOf({ kind: "prose", value: "short" })).toBeNull();
});

it("opens the files of a push: how many, then their names, then what is in one", async () => {
  const files = ["a.ts", "b.ts"].map((path) => ({ path, content: `${path} begins\nends` }));
  ask("push_files", { branch: "main", files });
  const { unmount } = await render(<ApprovalScreen requestId="ask" />);
  await fireEvent.press(screen.getByRole("button", { name: /2 files, 4 lines/ }));
  const params = { id: "ask", at: 0, field: 1 };
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/approvals/text", params });
  await unmount();

  await render(<ReadScreen requestId="ask" at={0} field={1} />);
  await fireEvent.press(screen.getByRole("button", { name: /b\.ts/ }));
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/approvals/text",
    params: { ...params, file: 1 },
  });
  await screen.rerender(<ReadScreen requestId="ask" at={0} field={1} file={1} />);
  expect(screen.getByText("b.ts begins")).toBeTruthy();
});

it("does not open files it cannot show", async () => {
  const packed = "JVBERi0xLjQK".repeat(1024);
  ask("send", { attachments: [{ filename: "a.pdf", content: packed }] });
  await render(<ApprovalScreen requestId="ask" />);
  expect(screen.getByText(/a\.pdf/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /a\.pdf/ })).toBeNull();
});
