# Design

The app has its own look. It shares the platform's name, logo and pet, not its screens.

**The idea: the logo is the controls.** The magnet lies along the bottom of every screen with the pet as its ball, and its two sides hold the two things that can be done now.

## Decided

| | |
| --- | --- |
| Name | **magenticX**, and **MX** under the icon |
| Logo | The magnet with the ball, flat, black and white |
| Icon | White magnet on black. On iPhone in dark mode, black on white |
| Colour | Pure black and white with a few greys. Colour belongs to the pet and to the person's own photo, so there is no accent colour |
| Themes | Light and dark, one design inverted. Follows the phone until the person chooses in the settings |
| Typeface | Geologica, drawn for Greek too |
| Sizes | **Four for the whole app**: 28 the one title of a screen, 20 what matters in it, 16 to read, 14 for details. Emphasis comes from place, not from ever larger or bolder letters |
| Corners | **Every box is round**, 34 for panels, 30 for cards, 24 for what sits in or beside them, 8 for small marks |
| Pet | One pet for the whole app, never remounted: it travels between screens. The platform's midnight orb, with its liquid |

## The dock

| Shape | Where | What it does |
| --- | --- | --- |
| `field` | Home | One line from edge to edge, with the plus and the microphone, and the pet free above it |
| `write` | Home and chat, while something is written | What both become with a tap: the text above, the controls below it, no taller than it has to be. First the plus and, at home, the agent; last the microphone and the pet |
| `composer` | Chat | The bar is the text field, and the pet sits small at its right end in a round of the bar's own colour, all the way round it. The round is only a little taller than the bar, above and below alike: never an arch over its head |
| `bar` | Approval | Two actions, the pet in the middle opens voice |
| `play` | Sign-in | The magnet is open, its two pills are the two ways in, and the pet plays (`play.ts`). Its home is the middle of the screen, where it floats, circles and turns over. Now and then it drops onto the pills, hops, rolls, hides and springs back up. A tap makes it turn over. **It never sleeps here**: a sleeping pet does not welcome |
| `open` | Sign-in, after a refusal | The same two pills, and the pet is sorry instead of playing |
| `call` | Voice | The magnet opens into two round controls, the microphone and end, and the pet is free and large: touching it interrupts the answer. **Nothing sits over the pet** |
| `inside` | Avatar | The same two controls on the same spot, and the pet flies into the character |
| `away` | Waiting for the browser | Only the pet |
| `down` | A long value of an approval, read whole | All of it has sunk under the edge, the pet with it, and the page has the whole screen |
| `mark` | The start of the app | The logo in the middle, as large and in the same place as on the splash screen. Its ball is not yet the pet |

**The way in is one movement, from the icon to home** (`src/shared/ui/arrival`), once per start. One rule holds for all of it: **nothing appears and nothing fades. A part comes from an edge of the screen or out of a part that is already there**, and leaves the same way.

1. The splash screen's logo stays for a moment. Its ball grows into the pet, in the middle, where the pet stays all the way. The magnet falls from around it and parts into the two ways in (`fallFrames`: the way is bent through the closed bar, so it never stops there). The words come from the right, the buttons' names from the ends of the buttons, the small print from below.
2. The words change like a belt: the new line pushes the old one out to the left, at the same pace (`glide.ts` has one pace for everything).
3. After signing in the pet is glad, the words leave, and the two pills come back up as home's one text field. Home's controls glide in from the edge beside them.

For someone who is already signed in the logo falls straight into home's text field. The app loads behind it, so nobody waits. After it the parts of a screen are simply there: `useArrival` says which stage it is, and `Arrives` and `glideIn` move a part. With reduced motion there is no way in. **A new size of the splash picture (`app.config.ts`) goes into `SPLASH_UNIT` too**, or the logo jumps.

A screen says what the dock shows with `useDock(...)`. The dock is drawn once, above the navigation (`src/shared/ui/dock`). Its shape is one set of numbers, so a change of screen is a change of numbers and the shape flows. **The pet is the bar's last control and turns into the button that sends** as soon as there is something to send, and back when there is not. In a dictation the same place ends it.

**The bar never fills with chips.** The agent is the only one. How freely the agent works and how long it thinks are behind the plus, and so are the connectors, and the agent's commands. The ones used most (on the side, research, deep research, workflow) stand on the first page as shortcuts; behind Commands is every one of them, as it is written (`/btw`, `/workflow`). In a conversation a ring before the microphone fills with the context window: a mark, without words. The one that is chosen, or the research that the next message goes on with, takes the agent's place in the same chip, and a tap leaves it. In the message it is a line over the words.

**The two controls of a call show how things are, not what a touch would do.** Only the open microphone is lit, with a ring that follows the voice, and the word under it says "Mic on" or "Muted". A screen reader hears both: the action as the name, the state as the value. Voice and avatar take them from one place (`src/shared/ui/call`), so they cannot differ.

## The screens

| Screen | Leads with |
| --- | --- |
| Sign-in | The pet at play on the two ways in. The magnet closes around it on the way home. The providers' marks keep their own colours, as their brand rules ask |
| Home | A new conversation, in the pattern people know from chat apps: the field is ready, says who it is written to, and changes it once it is open |
| Chat | Your message in a bubble, the answer as a page. What the agent did is one quiet line that opens. The top is the one people know from chat apps: the past conversations, the title, share, and a new one. The title has a small arrow and opens what can be done with the conversation. The words fade out before they reach it, once some have gone up there. **It is a place beside home, not a page under it**, so there is no way back in it. Only one asked on the side has one: over its title, small and grey, the name of its conversation behind an arrow up and to the left |
| Approval | Exactly what will be sent, as rows a person reads (Subject, Content, To recipients), never as code. The title says whose tool it is ("Gmail · Trash message"). The names of the rows share one column, so the values are read down. Values that belong together (an object, an item of a list) stand under the name of their part, said once. Files are one row, "50 files, 6100 lines", which opens their names and from there each one, whole; the way back leads to the request. A long value takes the full width under its name. Past 24 lines it shows its beginning and how many lines it has, and opens on a page of its own, where a file has its line numbers. **A command is never shortened**. **Yes takes a press and hold** of half a second, so a slip cannot approve. Nothing stands in between: once the answer has arrived, the next request of the same conversation comes in, or the conversation itself. Someone may have ten to answer, and two can look the same, so **Orbi answers each one** (`nod`): a jump for a yes, a shake of the head for a no, and over it the word with its number, "Approved · 1 of 3". It plays over what comes next, and nobody waits for it. The hold runs its full time with reduced motion too. A screen reader's double tap counts as deliberate |
| Voice | The agent's name in the same place as home, what it is doing, the words, and the pet below |
| Avatar | The same as voice, with a living character, one of 24 small furry ones. Its name is the title and opens who it is and what it wears. It turns with a finger, and a touch interrupts the answer |

**Three icons under the dock** go between text, voice and avatar (`src/shared/ui/dock/DockModes.tsx`), where the thumb is; their names are for screen readers. They are three routes, and a screen says which one it is with `mode` in `useDock`. The dock stands higher there, and the keyboard covers the icons. The top keeps only the past conversations, the bell, and on home the mask that has the next conversation be private.

**The demo looks like the app**, with three things of its own: a quiet pill under the two ways in ("Try it without an account", under and not over them, where the pet plays), the word "Demo" at the top, and three ready questions over the text field. Ready questions exist there alone. What needs an account opens one sheet with the two ways to sign in, and what was written stays in the field.

## The panels

| Panel | From | Holds |
| --- | --- | --- |
| Conversations | Left, the app slides aside | Search, a new conversation, past ones by day. At the bottom the person, with their photo or their initials, who opens the settings. Three dots: still working. One dot and a bolder title: unread, on every device, until it is opened on one of them. What was asked on the side hangs under its conversation on a thin line, the oldest first, and an arrow at the end of that row folds it away; then the row wears the dot for them too |
| Agents, characters, files to add, notifications, settings | Below, where the thumb is | One component (`shared/ui/panels/Sheet`), closed by a pull, the cross, a tap outside or Android's back |

- **The characters' sheet does not darken the screen**: the character steps back above it, to be seen while it changes. The 24 are two rows that slide sideways, so the sheet stays low.
- **A panel with a field stands on the keyboard.**
- **Notifications hold only what waits for the person**: approvals and questions, as cards. Running work shows in the list and inside its own conversation.
- **Notifications on the phone** carry the conversation's title and what happened, never what is said in it. They are offered once, in a panel of ours, while the first answer is awaited; Android asks only after a yes. Their page has one switch for each kind of news, a name and nothing else, for all the account's phones. A card above says when this phone lets none through.
- **The icons are the platform's own drawings** (`shared/ui/drawings.ts`), never ones that only look like them. A thing the platform has an icon for gets that one here too.
- **Settings start with the person**, large in the middle. Every line under them has an icon and says how it stands now; a line with more options opens in place, and closes once one is chosen.
- **Settings hold what makes sense on a phone.** Token usage and the person's own servers stay on the platform, and the panel says so. What needs a fresh sign-in opens the platform in the browser, after a panel that says why and where to go.

**The plus** stands first in the field, at home and in a conversation. It opens a sheet with photos, the camera and files, each through the phone's own picker. What was chosen waits in a row above the field, a picture as itself and anything else by name, and then sits above the words of the message. The limits are the platform's: 5 files, 25 MB in total. Under them stands what the agent may do without asking, with the platform's four choices and icons: for the conversation in front, or for the next one. A new conversation begins with the last choice, as on the platform.

**Dictation** is the microphone in the bar: the voice shows as lines where the text goes, a cross forgets it and a check has it written down. The words join the draft, to be read before they are sent.

**What can be done with something** is in one small menu beside it (`shared/ui/menu`), black and white like everything else.

| Where | What |
| --- | --- |
| Under an answer | A quiet row, as on the platform: copy, what you thought of it, read aloud, answer again, and behind the dots share up to here and a new conversation from here |
| Your message, held | Copy, select text, edit. A plain tap does nothing |
| The title of a conversation, or its line in the list, held | Rename, pin, mark as unread or read, archive, report, delete. From its title also find in it, from the list also share, which stands beside the title. Delete asks once more |

- **What is written while an answer is being written waits**, in a quiet box over the bar: it stands still while the answer grows. Each one can be taken back into the bar, and all of them can be sent now, which stops the answer. The button that stops and the one that sends stand side by side.
- **A question on the side opens a small conversation of its own** and changes nothing in the other, whose answer goes on. It is the first command in the sheet of the plus, or `/btw` in the text; the chip beside the plus says "On the side". Android's back returns to the conversation it was asked in.
- **What is said beside the conversation is a card over the bar**, not a message: where an old conversation was left. Closed with its ✕, gone when the conversation goes on. It is as tall as its words, up to about a third of the screen, then it rolls and fades at its end. It comes up softly from behind the bar and the words make room for it (0.28 s), and it goes back sooner (0.18 s). One written before shows as soon as the conversation is there. While a new one is written nothing shows, because there may be none. With reduced motion it is simply there.
- **A long list folds into months.** The newest is open, the others are one line with their count. The page rolls as one, never a list inside it.
- **Editing happens in the bar**, with the old words in it and a cross that leaves everything as it was. The draft that was there waits and comes back.
- **Nothing said before is lost**: a message edited, or an answer given again, keeps its earlier versions behind `‹ 1/2 ›`. An answer that went on after the report of a sub-agent is several messages for the platform and one for the reader: it is given again, copied and turned back whole, and what followed it goes at once. The number answers the touch at once; a long version is made ready in small pieces behind it, so the screen never stands still.
- **A link is made only after the panel says what it shows**, and until when.
- **Find** takes the place of the top. What is found is turned over: white on black.

**A picture** opens over the whole screen, on black in both themes: two fingers or a double tap bring it closer, a pull down puts it away, and one button hands it to the phone. A file that is not a picture goes straight to the phone's own choice of apps.

**While an answer is written** the button that stops it takes the microphone's place. What is typed meanwhile stays in the field. Under an answer there is at most one quiet line: that it is thinking, that it was stopped or not completed, or that it waited too long for the person.

**All that is written stays in view, and only the work folds.** What the agent wrote, at any point of its answer, and every message or report it received stand in the conversation. Its work between two of those (its thoughts, its tools, the sub-agents it started) is one quiet line (`features/chat/worked.ts`). While the agent works it shows only the latest step: when the next one comes, that one goes up and out of sight, and the new one rises in its place. Once the answer is done, and all it handed on, each stretch says how long it took, without the time it waited for the person, and counts what was done: "Worked for 9s · Read 3 files, started 2 agents". One of nothing but thoughts says "Thought for 4s". Sub-agents in the background count with the time of the slowest. These lines never wrap: what does not fit fades out at the right edge, without dots (`FadingLine`). A tap anywhere on one works, not only on its arrow. A tap opens a panel with that stretch alone, its count over its title and its sub-agents as themselves. In the panel of a sub-agent, where the whole story stands, each finished stretch of steps has a line that counts it, never by the names of the tools, and opens with a tap; the only one is open already. The steps are on one thread: an icon, what was done in words ("Read bill.pdf"), and under that what came of it. A tool's own name and its raw data are never shown. A tool of an MCP server carries that server's logo (`ServerMark`) in place of an icon, here and beside the title of its approval; one that failed or was refused keeps the icon that says so. When the agent looks up its own tools, the step has the logo of the service it is about ("See what Gmail offers, 29 tools"), and the tools it got ready stand under the title by name, each with its small logo.

**What agents say to each other is one line each** (`TalkRow`): a message received, a message sent, the report of a sub-agent that finished, or a look into what another one did. It opens where it stands, a look only to what was done, without thoughts and results. A closed line shows how the message begins, without the marks of its Markdown. One that failed or was stopped is a line alone. What woke the agent up (a message, a report) stands over its answer, also after that is done. The name in it is a way of its own, to that agent. **A conversation the agent began beside this one** (`StartedRow`) is such a line too, and stays in view after the answer: its title, where it stands (it breathes while it works, and says so when it is the person's turn), and a tap opens it. Its end stands the same way over the answer the agent went on with. The end of a sub-agent is told only when the agent the person talks to started it: one deeper down is the concern of the one above it.

**A sub-agent is Orbi with its name** (`HelperCard`), the one place in an answer with colour, and without a card around it. Its face says how it goes: it thinks, talks while the sub-agent writes, is surprised when an approval is needed, happy or sad at the end, asleep when it was stopped. Once it is over it holds still: only what works moves. Beside the name stands the time, and under it one line: what it does now, "Typing" with three dots, or how it stands. Until its first action, and after the app was opened again, the line is what it was asked. What works in the background has a small square that stops it. An approval that only let sub-agents start is not told again among the steps: Orbi says it. One that was refused is, once.

**A step opens only when there is more to it than its line.** A thought comes down from under itself. What a tool brought has a page of its own in the same panel, with a way back. Without an arrow the line has said it all: "found nothing", "the agent can't write in that folder".

| The step | Its page |
| --- | --- |
| Looked in a folder or in files | The files. Lines it found, with the words it looked for turned over |
| Wrote or changed a file | The file as text or code, or what went out and what came in |
| Could not change it | Why, and under that what it tried to change |
| Ran a command | The command and what it wrote back, on black in both themes, and the files it made |
| Looked at a picture | The picture. A tap shows it over the whole screen |
| Remembered, commented, checked on other work | The words themselves |
| A tool of an MCP server | The same page for all of them: whose it is, what it was asked, and what came back |

**The page of a server's tool asks what the answer is, never whose it is** (`features/chat/shape.ts`). A list is lines with a name, a sentence and a few facts, and each opens. Numbers without names are a table. One thing is its fields, with ids and hashes behind "Technical details". What failed says so first. When only a part of the answer came, one line under it says how much.

**What an agent made is one quiet card** (`ResultCard`): an icon or a small picture, a title, and one line that says how it stands or what it is doing now. A dot that breathes: still working. A tap opens it in a panel from below, live for as long as it goes on. A panel opened from another one begins at its top, names the ones above it in small letters over its title, and has a way back to where they were left.

| Card | Opens |
| --- | --- |
| A file with text, a document, the report of a research | A page to read, with one button that hands it to the phone. A document is always as it is now |
| A picture | Shown as itself in the answer, and over the whole screen with a tap |
| Any other file | The phone's own choice of apps |
| A research | Its questions, its sources and what it did. Its own steps never stand beside it in the answer |
| A workflow | What it does, what it assumed and what is still wrong. Its steps and its publishing are on the platform, and the panel says so |
| A sub-agent, or work in the background | What it was asked, what it did and what it said. Work in the background can be stopped there. The card leads with the name: what a sub-agent was asked often begins like what the one above it was asked |

**Everything an agent can write has a look of its own** (`shared/ui/markdown`), and nothing in it has square corners.

| It writes | It looks like |
| --- | --- |
| A name, a path or a command among words | Letters of code on a small round ground. A tap copies it. A long one runs over two lines, and only its ends are round |
| Code | A panel with the language and a button that copies all of it. As wide as it is, and only its beginning when it is long. Comments are quiet, and what a change takes out is crossed |
| A table | The same panel. Each column takes the room of its words, numbers stand to the right |
| A list | A dot, a ring or a dash by depth. A task has a box |
| `> [!TIP]` and the like | A note with an icon and a title. Any other quotation has a line at its side |
| Mathematics | Plain letters (`x² ≤ √n`), not a drawing |
| A picture of a site | The picture, brought by the platform so the site never learns who reads. When there is none, a card that leads to it |
| A web address | Without `https` and cut when long |

Small boxes among words take their ground from `useChipGround`, or they would not be seen on a panel.

**Sources** stand after the sentence as small round chips: the site's own picture and its name, in grey. In the row under the answer, right after its buttons, the pictures of the first three sites lie one over the other, with how many pages there are; a tap opens the list with a title and a few words of each. A site's own small picture keeps its colours.

**An agent that waits** has a card in the conversation and the same one behind the bell. An approval is the loudest thing on the screen and opens to be read in full; several at once are asked one by one and sent together. Work in the background asks in the same way, with its own name on the card. A question is answered with a tap, or in the person's own words in the bar below, which says so.

**Text fields keep their own text.** Writing it back at every letter (`value`) loses letters when someone types fast.

**Nothing to show yet** has one look everywhere (`LoadState`): on its way, or what went wrong and a way to try again.

**The app is laid out from the left on every phone** (`supportsRTL` in `app.config.ts`), because all its languages are read that way. A phone in Arabic or Hebrew would turn around what stands on a screen, but not the way it moves. A language read from the right needs both first.

## Open

- Tablets and landscape

The interactive prototype these screens come from is outside the repository, in the design previews on port 5796 (`#mobile`).

## Steps for a screen

1. Draw it, with two directions when the choice is real.
2. The user picks.
3. Build it with the tokens and the parts in `shared/ui`.
4. Look at it on a phone: light and dark, English and Greek, large text, a small phone.

## Icon files

`assets/images/` is exported from the logo's master drawing. Android cuts icons into its own shape, so its foreground image keeps a wide empty margin.

The pet's two soft lights (`pet-glow.png`, `pet-floor.png`) are drawn by `node scripts/pet-lights.mjs`. They carry a fine grain on purpose: without it a light that fades into black shows rings.
