/** What a request about the person's own conversations says before a yes: titles, never ids. */
import { renderHook } from "@testing-library/react-native";

import { showLanguage, startI18n } from "@/shared/i18n";
import { useRequest } from "@/shared/ui/waiting";

const A = { id: "id-a", title: "Trip to Rome" };
const B = { id: "id-b", title: "Bills" };
const asked = async (name: string, args: object) => {
  const content = { value: { action_requests: [{ name, args }] } };
  const { result } = await renderHook(() => useRequest(content));
  const [{ title, fields }] = result.current;
  return { title, said: fields.map(({ label, value }) => [label, value].filter(Boolean)) };
};

beforeEach(async () => {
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

it("says where a value belongs when its name is there twice", async () => {
  const at = (dateTime: string) => ({ dateTime, timeZone: "UTC" });
  const event = { start: at("10:00"), end: at("11:00") };
  expect((await asked("outlook__create-event", event)).said).toEqual([
    ["Start · Date time", "10:00"],
    ["Start · Time zone", "UTC"],
    ["End · Date time", "11:00"],
    ["End · Time zone", "UTC"],
  ]);
});

it("keeps a file of data as the file it is", async () => {
  const file = { file_path: "a.json", content: '{"a": {"b": 1}}' };
  expect((await asked("write_file", file)).said).toContainEqual(["Content", file.content]);
});
