/** A conversation with another screen in front of it, such as voice. */
import { act, renderHook } from "@testing-library/react-native";

import { useConversation } from "@/features/chat/hooks/useConversation";
import { useWorkspace } from "@/shared/workspace";

import { showSample } from "../sample";

const write = (title: string) =>
  act(async () =>
    useWorkspace.setState(({ conversations }) => ({
      conversations: {
        ...conversations,
        bill: { ...conversations.bill, agent: { id: "omni", name: title } },
      },
    })),
  );

it("is not drawn while nobody sees it, and is up to date the moment it is back", async () => {
  showSample();
  let drawn = 0;
  const { result, rerender } = await renderHook(
    ({ inFront }: { inFront: boolean }) => {
      drawn += 1;
      return useConversation("bill", inFront);
    },
    { initialProps: { inFront: true } },
  );
  await write("one");
  expect(result.current.agent.name).toBe("one");
  await rerender({ inFront: false });
  const before = drawn;
  await write("two");
  await write("three");
  expect(drawn).toBe(before);
  await rerender({ inFront: true });
  expect(result.current.agent.name).toBe("three");
  await write("four");
  expect(result.current.agent.name).toBe("four");
});
