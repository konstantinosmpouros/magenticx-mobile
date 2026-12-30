import { presentInterrupt } from "@/core";
import {
  catalogues,
  coreCatalogues,
  LANGUAGES,
  FALLBACK_LANGUAGE,
  pickLanguage,
  startI18n,
} from "@/shared/i18n";

/** Every text of a catalogue with its dotted path, in the order of the paths. */
function textsOf(node: object, prefix = ""): [string, string][] {
  return Object.entries(node)
    .flatMap(([key, value]): [string, string][] =>
      typeof value === "object" && value !== null
        ? textsOf(value, `${prefix}${key}.`)
        : [[`${prefix}${key}`, String(value)]],
    )
    .sort(([a], [b]) => (a < b ? -1 : 1));
}
const keysOf = (node: object) => textsOf(node).map(([path]) => path);

describe("the catalogues", () => {
  it.each(Object.entries(catalogues))("%s has exactly the English keys", (_language, words) => {
    expect(keysOf(words).sort()).toEqual(keysOf(catalogues.en).sort());
  });
});

/** What is filled in later, by the path of its text. */
const blanksOf = (node: object) =>
  textsOf(node).map(([path, text]) => [path, (text.match(/{{[^}]+}}/g) ?? []).sort().join()]);

describe("every translation", () => {
  it.each(LANGUAGES.map(({ id }) => id))("%s leaves the same blanks as English", (id) => {
    expect(blanksOf(catalogues[id])).toEqual(blanksOf(catalogues.en));
    expect(blanksOf(coreCatalogues[id])).toEqual(blanksOf(coreCatalogues.en));
  });

  it("can be chosen", () => {
    expect(LANGUAGES.map(({ id }) => id).sort()).toEqual(Object.keys(catalogues).sort());
  });
});

describe("the words of the platform's logic", () => {
  it.each(Object.entries(coreCatalogues))("%s has exactly the English keys", (_language, words) => {
    expect(keysOf(words).sort()).toEqual(keysOf(coreCatalogues.en).sort());
  });

  it("name every request, never by a key", () => {
    startI18n();
    const args = {
      ...{ file_path: "a.md", path: "a.md", content: "x", command: "ls", query: "x" },
      ...{ name: "x", description: "x", subagent_type: "research", old_string: "a" },
    };
    const names = [
      ...["task", "write_file", "edit_file", "execute", "read_file", "view_image", "remember"],
      ...["forget", "search_past_conversations", "workflow_open", "create_skill", "server/tool"],
      ...["start_async_task", "update_async_task", "cancel_async_task", "own_tool"],
      ...[
        "message_agent",
        "check_session",
        "check_subagent",
        "web_search",
        "render_chart",
        "write_todos",
      ],
      ...["start_conversation", "list_conversations", "rename_conversations"],
      ...["pin_conversations", "archive_conversations"],
      ...["user_guide", "user_setup", "discover_tools", "load_tools"],
    ];
    const requests = names.flatMap((name) => [
      { name, args },
      { name, args: {} },
    ]);
    const said = JSON.stringify(presentInterrupt({ value: { action_requests: requests } }));
    expect(said).not.toMatch(
      /approvalSummary|toolTitle|toolMeta|lib\.tools|conversationTools|conversationRow/,
    );
  });
});

describe("pickLanguage", () => {
  it("takes the first of the phone's languages the app speaks", () => {
    expect(pickLanguage(["ja", "el", "en"])).toBe("el");
  });

  it("falls back to English", () => {
    expect(pickLanguage([null, "ja"])).toBe(FALLBACK_LANGUAGE);
  });
});
