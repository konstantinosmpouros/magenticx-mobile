import { catalogues, FALLBACK_LANGUAGE, pickLanguage } from "@/shared/i18n";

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

describe("pickLanguage", () => {
  it("takes the first of the phone's languages the app speaks", () => {
    expect(pickLanguage(["ja", "el", "en"])).toBe("el");
  });

  it("falls back to English", () => {
    expect(pickLanguage([null, "ja"])).toBe(FALLBACK_LANGUAGE);
  });
});
