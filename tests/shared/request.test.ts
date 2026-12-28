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
