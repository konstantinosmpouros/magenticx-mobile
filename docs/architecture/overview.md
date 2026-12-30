# Overview

The app is a second front end for the platform. It has no server of its own: every conversation, agent, file and key stays where it is today, behind the bridge.

```mermaid
flowchart TB
    subgraph App["magenticX mobile"]
      direction TB
      app["app<br/>routes, navigation"]
      features["features<br/>home · chat · approvals · voice · avatar<br/>auth · attachments · conversations · notifications · settings"]
      shared["shared<br/>config · theme · ui · i18n · preferences · session · attachments · commands · servers · push · workspace"]
      core["core<br/>platform (copies) + adapters"]
      app --> features --> shared --> core
    end
    App -->|"HTTPS + SSE, Bearer token"| nginx["agentic_ui nginx<br/>agents.magenticx.com"] --> bridge["dialogue_bridge"] --> agents["agents"]
```

## The four layers

| Layer | Holds | Never holds |
| --- | --- | --- |
| `app` | One thin file per route | Logic, API calls |
| `features` | One folder per thing a person does | Another feature's insides |
| `shared` | Design system with the dock and the pet, language, the person's choices (`preferences`), the session and the requests made with it (`session`), the files waiting to be sent (`attachments`), the commands an agent runs and which one goes with the next message (`commands`), the services the person is connected to (`servers`), the person's work (`workspace`), the phone's notifications (`push`), a look around without an account (`demo`) | Knowledge of a feature |
| `core` | The platform's rules and contracts | React, screens, words |

`eslint.config.js` enforces the direction, so the shape does not depend on anyone remembering it.

## What the first version covers

| In the app | Stays on the platform |
| --- | --- |
| Sign-in, conversations, chat with live answers | Agent builder, workflow builder |
| Voice, dictation, read-aloud | Canvas editing |
| Approvals and agents' questions | Plugins and MCP management |
| Notifications | Provider keys, usage pages |

This scope is a proposal, not yet confirmed.

## State

| Kind | Where |
| --- | --- |
| Tokens | Keychain / Keystore, through `expo-secure-store` |
| What the server owns (conversations, messages) | Fetched, cached in memory without the pictures |
| A running answer | Rebuilt by the core's reducer from the live stream, resumed from the last event after a drop |
| Interface choices (theme, language, how long each agent thinks) | On the device, `shared/preferences` over AsyncStorage. Nothing private goes there |
| What the person chose for all their devices (voice, personality, memory), their providers, links and account | On the platform. `features/settings/held.ts` keeps the last answer in memory only |

Packages for these are added with the feature that first needs them.

### The person's work

`shared/workspace` holds it for every screen, in memory only: asked for after the sign-in, forgotten with the sign-out.

| File | Does |
| --- | --- |
| `api.ts` | Asks and sends, through the platform's own calls in the core |
| `listen.ts` | Listens to anything the platform tells piece by piece, whatever happens to the connection |
| `follow.ts` | A running answer, until its end |
| `tasks.ts` | Work an agent handed to others in the background: a tree for each conversation, what waits in it, and stopping it. Also the lines that tell of the list |
| `rows.ts` | The list as plain rows: what comes in, what leaves, and where each stands |
| `memory.ts` | Which conversations stay on the phone: the last five used, and every one that still needs the person |
| `messages.ts` | Turns the platform's messages into the ones the screens draw: one branch, the newest |
| `waiting.ts` | What a paused answer needs from the person: a yes or no, or answers |
| `manage.ts` | What can be done with a conversation besides talking: name, pin, archive, report, share, keep a private one. What stands under it goes with it |
| `effort.ts` | How long each agent thinks first: the levels of its model, and the one the person chose |
| `context.ts` | How full the agent's context window is, and summarizing the older messages by hand |
| `useWorkspace.ts` | The store the screens read, and what a person can do |

- An answer is written on the platform, not on the phone. A lost connection, or a phone put away, goes on from the last event.
- A message shows at once. If it does not leave, it stays in its place with the reason and a way to send it again.
- What is already on the screen stays there when the connection is lost.
- `recent` is the list, and only that. A private or an archived conversation never enters it, from wherever it comes (`unlisted`): it is known by its id while it is open.

### The demo

A guest has no account, so nothing of theirs may reach the platform. `shared/demo` gives the session a stand-in, and `authorized()`, which every request goes through, hands it the request instead of the network. The stand-in answers in the platform's own shapes, live answers too, so the screens above it are the real ones and know nothing of a demo.

What a guest cannot do (their own message, dictation, the microphone, anything the stand-in does not know) opens one sheet with the two ways to sign in. When it is on: [releasing.md](../development/releasing.md#the-demo).

### Voice

Voice is not a second way to run an agent: every turn is an ordinary message of a conversation (`shared/voice/useVoice.ts`).

| Step | Where |
| --- | --- |
| Find where the person starts and stops | On the phone: the platform's own turn detector, from the core |
| What was said, in words | `POST /voice/agent/{user}/transcribe`, the turn as a WAV that is never written on the phone |
| A dictated message, in words | `POST /speech/dictation/{user}`, the same kind of WAV |
| The answer | A normal run with `effort: "none"`, so the first words come soon |
| Read it out | `POST /voice/agent/{user}/speak`, piece by piece while it is written; each sound file is deleted once heard |

**One speaks at a time.** The microphone is closed while the agent thinks or speaks: `expo-audio`'s stream does not cancel echo, and on an iPhone it takes the sound for itself. The person cuts in by touching the pet.

**A question is answered by voice, an approval never is.** A yes heard in the room must not run a command: voice says that something waits, and the card is on the screen.

It closes the microphone when muted, after three silent minutes, when the screen or the app is left, and at the end.

**The screen stays on only while somebody talks, listens or thinks** (`shared/voice/awake.ts`): in a call, a dictation and a reading. A call whose microphone closed by itself lets it go dark. A dictation ends when the app is put away, and keeps what was said.

**Voice and avatar are one call with two faces.** Both take it from `shared/ui/call`. When the person goes from one to the other, the conversation and the sentence being heard go on: the screen that leaves waits a moment (`TAKEOVER_MS`) for the next one to take over. The microphone never waits, it closes at once.

### The characters

The avatars are the platform's own Three.js characters, in a transparent WebView (`stage/`, see its README).

| Choice | Why |
| --- | --- |
| A WebView, not `expo-gl` | The same engine as the platform, unchanged, on its own thread: the fur cannot slow the voice. It runs in Expo Go too |
| One packed page, no network | A content policy allows nothing from outside, and the view follows no link |
| Characters made in code, no model files | The page is all there is to load, and only who is seen is made |
| A picture when 3D does not start | An old phone still has a face to talk to |

It draws nothing while its screen is not in front.

### What waits for the person

A paused answer says so in its own events, so the app only knows what waits in an answer it listens to. It asks for the running ones after the sign-in, when it comes back to the front, when the bell opens and every 30 seconds, and listens to up to two on its own. When the list says that an answer waits, that one goes before one that is only being written. Work in the background is asked for in the same way, and the conversation in front is told about its own as it happens.

The conversation in front may be open on the web too. Its events tell of every answer that begins, asked for there or here, and the app then reads the conversation and follows the answer. They tell only what happens from then on, so the conversation is also read again when the app comes back to the front, when the line opens again after a break, and when a running answer is found whose message is not on the screen. All of these wait for one reading (`catchUp`), and none happens while something the person asked for here is on its way, since its answer brings the conversation.

**The list is live too.** What starts, ends, waits, is renamed, put away or deleted on another device shows in the list at once. The line of the conversation in front carries it; with none in front the list has a line of its own (`watchList`). Neither says what was missed, so the list is read again each time one opens. A row that changed here while the list was being read is newer than what comes (`afterReading`).

Android holds five connections to one place at a time, so the lines are counted. At home: the list, two answers and one task. With a conversation in front: its own events with the list, its own answer, one other answer and one task. One line is always left for what the person does.

- `decide` and `answer` tell the platform. What was said leaves the list when the platform took it, not before.
- What a task waits for goes to the task, not to the answer that began it, which may be long over.
- A decision that never shows in the answer's events comes back to the list after 20 seconds of silence, as on the web. Sent twice, the platform counts it once.
- The words of a request come from the core (`presentInterrupt`), in the app's own tone (`shared/i18n/locales/core.*.json`).
- The cards are in `shared/ui/waiting`, the same behind the bell and in the conversation.

## Three apps from one codebase

`APP_VARIANT` picks the identity, so all three can be installed side by side.

| Variant | Name | Id | Talks to |
| --- | --- | --- | --- |
| `development` | MX Dev | `com.magenticx.app.dev` | the local stack |
| `preview` | MX Preview | `com.magenticx.app.preview` | agents.magenticx.com |
| `production` | MX | `com.magenticx.app` | agents.magenticx.com |
