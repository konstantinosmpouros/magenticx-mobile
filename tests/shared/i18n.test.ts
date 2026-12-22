import { presentInterrupt } from "@/core";
import {
  catalogues,
  coreCatalogues,
  FALLBACK_LANGUAGE,
  pickLanguage,
  startI18n,
} from "@/shared/i18n";

/** Every key of a catalogue, as dotted paths. */
function keysOf(node: object, prefix = ""): string[] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === "object" && value !== null
      ? keysOf(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

describe("the catalogues", () => {
  it.each(Object.entries(catalogues))("%s has exactly the English keys", (_language, words) => {
    expect(keysOf(words).sort()).toEqual(keysOf(catalogues.en).sort());
  });
});

describe("the words of the platform's logic", () => {
  it("have the same keys in every language", () => {
    expect(keysOf(coreCatalogues.el).sort()).toEqual(keysOf(coreCatalogues.en).sort());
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
    ];
    const requests = names.flatMap((name) => [
      { name, args },
      { name, args: {} },
    ]);
    const said = JSON.stringify(presentInterrupt({ value: { action_requests: requests } }));
    expect(said).not.toMatch(/approvalSummary|toolTitle|toolMeta/);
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
