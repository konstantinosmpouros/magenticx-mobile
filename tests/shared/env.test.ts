import { parseEnv } from "@/shared/config/env";

describe("parseEnv", () => {
  it("keeps only the origin of an https address", () => {
    expect(parseEnv({ apiUrl: "https://agents.magenticx.com/some/path/" })).toEqual({
      apiUrl: "https://agents.magenticx.com",
      demo: false,
    });
  });

  it("has a demo only when the build says so", () => {
    const apiUrl = "https://agents.magenticx.com";
    expect(parseEnv({ apiUrl, demo: "1" }).demo).toBe(true);
    expect(parseEnv({ apiUrl, demo: "" }).demo).toBe(false);
  });

  it.each(["http://localhost:8050", "http://10.0.2.2:8050"])(
    "allows the local stack: %s",
    (url) => {
      expect(parseEnv({ apiUrl: url }).apiUrl).toBe(url);
    },
  );

  it.each([
    undefined,
    "",
    "agents.magenticx.com",
    "http://agents.magenticx.com",
    "ftp://localhost",
  ])("refuses %p and names the variable", (url) => {
    expect(() => parseEnv({ apiUrl: url })).toThrow("EXPO_PUBLIC_API_URL");
  });
});
