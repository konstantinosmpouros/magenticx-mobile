/** The parts of a context window, as shares of all of it. */
import { groupsOf, percent } from "@/features/chat/fullness";

it("puts the parts in their groups, as shares of the whole window", () => {
  const groups = groupsOf({
    ...{ tokens: 50, window: 1000 },
    breakdown: [
      { part: "instructions", tokens: 10 },
      { part: "memory", tokens: 10 },
      { part: "mcp", tokens: 0 },
      { part: "replies", tokens: 30 },
    ],
  });
  expect(groups).toEqual([
    {
      ...{ name: "system", share: 0.02 },
      parts: [
        { name: "instructions", share: 0.01 },
        { name: "memory", share: 0.01 },
      ],
    },
    { name: "messages", share: 0.03, parts: [{ name: "replies", share: 0.03 }] },
  ]);
  expect(groupsOf({ tokens: 50, window: 1000 })).toEqual([]);
});

it("writes a share as its language does, and never a trace as nothing", () => {
  expect(percent(0.342, "en")).toBe("34%");
  expect(percent(0.0234, "en")).toBe("2.3%");
  expect(percent(0.0001, "en")).toBe("<0.1%");
  expect(percent(0, "en")).toBe("0%");
  expect(percent(0.0234, "el")).toMatch(/^2,3\s?%$/);
});
