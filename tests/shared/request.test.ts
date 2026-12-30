/** What a request about the person's own conversations says before a yes: titles, never ids. */
import { renderHook } from "@testing-library/react-native";

import { showLanguage, startI18n } from "@/shared/i18n";
import { useRequest } from "@/shared/ui/waiting";

let mockServers: object | null = null;
jest.mock("@/shared/servers", () => ({ useServerList: () => mockServers }));

const A = { id: "id-a", title: "Trip to Rome" };
const B = { id: "id-b", title: "Bills" };
const asked = async (name: string, args: object) => {
  const content = { value: { action_requests: [{ name, args }] } };
  const { result } = await renderHook(() => useRequest(content));
  const [{ title, fields }] = result.current;
  return { title, said: fields.map(({ label, value }) => [label, value].filter(Boolean)) };
};

beforeEach(async () => {
  mockServers = null;
  startI18n();
  await showLanguage("en");
});

it("names a single one in the title, and lists several under it", async () => {
  expect(await asked("archive_conversations", { conversations: [A], archived: true })).toEqual({
    ...{ title: "Archive “Trip to Rome”", said: [] },
  });
  expect(await asked("pin_conversations", { conversations: [A, B], pinned: false })).toEqual({
    ...{ title: "Unpin 2 conversations", said: [["• Trip to Rome\n• Bills"]] },
  });
});

it("shows each old name with the new one", async () => {
  const conversations = [{ ...A, new_title: "Rome in July" }];
  expect((await asked("rename_conversations", { conversations })).said).toEqual([
    ["Trip to Rome", "Rome in July"],
  ]);
});

it("shows what a new one begins with", async () => {
  expect(await asked("start_conversation", { title: "Rome", message: "Plan it." })).toEqual({
    ...{ title: "New conversation “Rome”", said: [["Opens under this one", "Plan it."]] },
  });
});

it("reads an email that arrives inside other values as rows, and leaves nothing out", async () => {
  const text = "Hello Maria,\nthe offer is ready.";
  const body = {
    ...{ subject: "Offer", body: { contentType: "text", content: text } },
    toRecipients: [{ emailAddress: { address: "maria@example.com" } }],
    ccRecipients: [],
  };
  expect((await asked("outlook__send-mail", { body })).said).toEqual([
    ["Subject", "Offer"],
    ["Content type", "text"],
    ["Content", text],
    ["To recipients", "maria@example.com"],
    // It can mean "clear them", so it is said.
    ["Cc recipients", "[]"],
  ]);
});

it("says where a value belongs, without the names that say nothing", async () => {
  const at = (dateTime: string) => ({ dateTime, timeZone: "UTC" });
  const event = { eventId: "e1", body: { start: at("10:00"), end: at("11:00"), isAllDay: false } };
  expect((await asked("outlook__update-calendar-event", event)).said).toEqual([
    ["Event id", "e1"],
    ["Start", "10:00"],
    ["Start · Time zone", "UTC"],
    ["End", "11:00"],
    ["End · Time zone", "UTC"],
    ["Is all day", "No"],
  ]);
  const move = { messageId: "m1", body: { DestinationId: "archive" } };
  expect((await asked("outlook__move-mail-message", move)).said).toEqual([
    ["Message id", "m1"],
    ["Destination id", "archive"],
  ]);
});

it("reads people and files as a line each, and a file by its size", async () => {
  const content = "JVBERi0xLjQK".repeat(1024);
  const mail = {
    toRecipients: [{ emailAddress: { name: "Maria", address: "maria@example.com" } }],
    attendees: [{ emailAddress: { address: "nikos@example.com" }, type: "required" }],
    attachments: [{ filename: "offer.pdf", content }],
  };
  expect((await asked("outlook__send-mail", mail)).said).toEqual([
    ["To recipients", "Maria, maria@example.com"],
    ["Attendees", "nikos@example.com, required"],
    ["Attachments", expect.stringMatching(/^offer\.pdf, File data, 9 kB$/)],
  ]);
  expect((await asked("drive__create_file", { title: "offer.pdf", content })).said[1]).toEqual([
    "Content",
    "File data, 9 kB",
  ]);
});

it("draws a short text's bold words, not their markers", async () => {
  const args = { subagent_type: "researcher", description: "Compare **three**." };
  const content = { value: { action_requests: [{ name: "start_async_task", args }] } };
  const { result } = await renderHook(() => useRequest(content));
  expect(result.current[0].fields[1]).toMatchObject({ kind: "markdown", value: args.description });
});

it("keeps a file of data as the file it is", async () => {
  const file = { file_path: "a.json", content: '{"a": {"b": 1}}' };
  expect((await asked("write_file", file)).said).toContainEqual(["Content", file.content]);
});

it("says whose tool it is, though most connectors' tools come without a name", async () => {
  const server = (name: string, ...tools: string[]) => ({
    ...{ id: name.toLowerCase(), name },
    tools: tools.map((tool) => ({ name: tool })),
  });
  mockServers = {
    catalogue: [],
    servers: [
      server("Gmail", "trash_message"),
      server("GitMCP", "search_code"),
      server("Wolfram", "WolframLanguageEvaluator"),
    ],
  };
  const title = async (name: string) => (await asked(name, { id: "1" })).title;
  expect(await title("trash_message")).toBe("Gmail · Trash message");
  expect(await title("search_code")).toBe("GitMCP · Search code");
  expect(await title("WolframLanguageEvaluator")).toBe("Wolfram · Language evaluator");
  // Not a connector's: it keeps its own words.
  expect(await title("execute")).not.toContain("·");
});

it("draws a number as any other value, and code as code", async () => {
  const content = {
    value: { action_requests: [{ name: "x__y", args: { page: 5, more: { rules: {} } } }] },
  };
  const { result } = await renderHook(() => useRequest(content));
  expect(result.current[0].fields).toMatchObject([
    { kind: "text", value: "5", mono: false },
    { kind: "text", value: "{}", mono: true },
  ]);
});
