# chat

One conversation: the messages, the live answer, the composer, attachments.

- The answer is built by `reduceTimelineEvents` from `@/core`, the same rules as on the web. This folder only draws the blocks.
- `answer.ts` says what of an answer can be drawn, and the one line the reader has to know under it.
- `steps.ts` says what an agent did, step by step, in words. The conversation has one line for them (`WorkLine`): `WorkBlock` rolls the latest step through it. `Steps` draws them all, in the panels, each finished stretch under a line that counts what was done (`chainTitle`).
- `TalkRow` is what agents say to each other, between the steps. `withAgentTalk` from the core takes those calls out of the steps. `useHeard` puts the message that woke the agent up at the top of the answer it wrote for it.
- `StartedRow` is a conversation the agent began beside this one. Where it stands comes from the list and from what waits (`shared/workspace`), never from the answer. `useEnded` puts its end over the answer the agent went on with.
- `components/results` draws what a tool brought. `toolPage` gives a step its page, or nothing when its line says it all: only then has the step no arrow. Our own tools have views made for them; every other goes through `shape.ts` (what is this answer?) and `Result`. A new tool of the platform gets a view here, or it is shown like a server's.
- `useServers` knows whose a tool is, from the person's own list of MCP servers.
- `AnswerBlocks` draws what an agent said, did and made. Results share one card (`ResultCard`), and a tap opens them in a panel (`look.ts`, `components/looks`), which goes on living while it is open.
- `sources.ts` and `useSources` turn the marks in a text into the names of the sites. A mark nobody knows is left out.
- `AnswerActions` and `MyMessage` hold what can be done with a message. Every version of it comes from the conversation's `tree` (`shared/workspace`); the list draws one line through it.
- What is written while an answer is being written waits on the platform (`shared/workspace/queue.ts`). `WaitingWords` shows it over the bar, where it stands still while the answer grows.
- A question on the side (`/btw`) is a conversation of its own: `ChatDock` begins it with the store's `aside` and opens it. `ChatBar` has the way back over its title.
- `useRecap` says where an old conversation was left: at once when it was written before, otherwise it asks. It is not a message: `NoteCard` stands over the bar, above the words that wait.
- `useDockRoom` is the room the list leaves for the bar and for what stands over it, and how the words move when that changes.
- The ring in the open bar shows how full the context window is. `ContextSheet` shows what fills it (`fullness.ts`) and makes room.
- `useFind` looks into the open conversation. `shared/ui/Found` marks the words wherever text is drawn.
- The message list is virtualised from the first version.
