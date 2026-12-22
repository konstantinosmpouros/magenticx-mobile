# chat

One conversation: the messages, the live answer, the composer, attachments.

- The answer is built by `reduceTimelineEvents` from `@/core`, the same rules as on the web. This folder only draws the blocks.
- `answer.ts` says what of an answer can be drawn, and the one line the reader has to know under it.
- The message list is virtualised from the first version.
