# chat

One conversation: the messages, the live answer, the composer, attachments.

- The answer is built by `reduceTimelineEvents` from `@/core`, the same rules as on the web. This folder only draws the blocks.
- `answer.ts` says what of an answer can be drawn, and the one line the reader has to know under it.
- `AnswerActions` and `MyMessage` hold what can be done with a message. Every version of it comes from the conversation's `tree` (`shared/workspace`); the list draws one line through it.
- `useFind` looks into the open conversation. `shared/ui/Found` marks the words wherever text is drawn.
- The message list is virtualised from the first version.
