/** The answer stream must survive chunks that cut an event, or a Greek letter, in half. */
import { readSseStream, type SseEvent } from "@/core";

function bodyOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

it("rebuilds events cut at every byte", async () => {
  const bytes = new TextEncoder().encode(": ping\n\nid: 7-0\nevent: event\ndata: Καλημέρα\n\n");
  const events: SseEvent[] = [];
  await readSseStream(bodyOf(Array.from(bytes, (byte) => Uint8Array.of(byte))), (event) =>
    events.push(event),
  );
  expect(events).toEqual([{ event: "event", id: "7-0", data: "Καλημέρα" }]);
});
