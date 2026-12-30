# Platform contract

What the app uses of the platform, first checked against `magenticx` at `3bb79388`; the sign-in needs dialogue_bridge v2.21.29 or newer. Work listed as missing happens in that repo.

| Need | Today | For the app |
| --- | --- | --- |
| Reaching it | The app calls the same public address as the web, `https://agents.magenticx.com`. Checked on 2026-12-22 with an app's user agent: Cloudflare lets it through and the bridge answers in JSON. **Nothing new opens on the server** | Ready |
| Calling the API | The bridge accepts `Authorization: Bearer`, and asks no CSRF token of a request with a bearer and no session cookie. The request budget is per person, read from the same header | Ready |
| Conversations, agents | `/conversations/{user}`, `/pinned`, `/{conversation}`, `/catalog/agents` | In use |
| Putting conversations in order | `/pin`, `/unread` and `/read` (each summary says `isUnread`: an answer ended and no screen has said `seen`, or the person marked it; from bridge 2.21.43 on), `/archive`, `/unarchive`, `/archived` (by `month` and `q`, pages begin at 1) and `/archived/months` for how many each month holds, `/report`, and `/visibility`, which keeps a private one for good | In use |
| Sending a message | `POST /inference/runs/{user}/start` (`new`, `send`), files inside it as base64 | In use |
| A message while an answer runs | The same start with `queue_if_busy`: 202 and the whole queue, up to five, without files. `GET /conversations/{user}/{conversation}/events` says what waits (`queue`), and of every answer that begins, whichever screen asked for it (`run_started`). `DELETE …/queued-messages/{id}` takes one back | In use |
| The list, live | `conversation` `{conversation: summary, waiting}` and `conversation_removed` `{conversation_id}`, on whatever device it happened. They come on the events of the conversation in front, and with none in front on `GET /conversations/{user}/sidebar/events` (from bridge 2.21.51). `waiting` is `null` when the change does not say, as a new name or a pin (from 2.21.52). Nothing is repeated after a break. A background task that only begins to wait is not told, nor what the automatic archive puts away | In use |
| Commands and research | `GET /commands/{user}/{agent}`, and `message.command` on the start. A follow-up to a research or a workflow goes to that answer's own agent | In use. Of the actions of the web's screens only `/btw` |
| An agent and the person's conversations | It begins one beside the one it is in, renames, pins and archives. The channel of the conversation says so at once: `conversations` `{conversations: [summary…], run}`, with `run` for the first answer of a new one. Its end comes back as a `task_notification` whose `task_notice` has the `conversation_id` | In use, from bridge 2.21.44 and agents 1.24.34 on |
| Sub-agents, live | On the same channel: `task` with each change of one, and `task_activity` `{task_id, activity}` with what it does now, a tool (`name`, `args`) or `writing`. The second is never stored: after a break nothing is known until the next one. The report of one that finished is `text` on its `task_notice`, or in the `TASK_SETTLED_INLINE` of an answer already being written | In use, from bridge 2.21.53 and agents 1.24.41 on. An older platform sends neither, and the line says what the sub-agent was asked |
| Asking on the side (`/btw`) | A new conversation with `nestedIn: { conversationId, messageId }` on the start, one level deep, always with the other's agent and privacy. The lists hold only conversations of their own, each with its `nested`, which are not counted in a page; every summary and detail says its `nestedParentId`. Deleting, archiving and bringing back reach the others with it. One that is nested is never pinned, nor saved apart from a private parent (409) | In use, from bridge 2.21.41 and agents 1.24.32 on. An app that has it must not go out before them |
| Where it was left | `recap` on a message: the words, empty once closed, missing or `null` when none were written (from bridge 2.21.41). Only for `null`: `POST …/recap` when the last message is a day old. `DELETE …/recap/{message}` when it is closed | In use |
| How long the agent thinks | `GET /agents/{user}/{agent}/model` and `GET /providers/{user}/models` for the levels, `message.effort` on the start | In use. A spoken message always goes with `none` |
| Connectors | `GET /plugins/{user}/mcp-servers`, `PATCH …/{server}` with `enabled` | All that are set up, let in with an account, a key or nothing (one thing since bridge 2.21.45). On and off. Adding a new one stays on the web |
| How full the context is | Comes with every answer. `POST /conversations/{user}/{conversation}/compact`, and `/compact/undo` until the next message | In use |
| Settings | `/preferences/{user}`, one document, written whole. `/providers/{user}`: list, on and off, check, and the search model | In use. Keys only change on the web |
| Archiving by itself | `GET` and `PUT /preferences/{user}/auto-archive`, in months | In use |
| Shared links | `GET /conversations/{user}/shares/months`, `GET …/shares` by `state`, `month` and `q`, `DELETE …/{conversation}/share/{share}` | In use |
| Account | `/auth/session`, `PATCH /account/{user}/profile`, `PUT` and `DELETE …/avatar`, `/auth/identities`, `GET /auth/sessions` and `DELETE …/{id}` (the devices; a platform without them shows only "Sign out everywhere"), `POST /auth/sessions/revoke-all`, `/export/{user}` | In use. Linking another way to sign in and deleting the account stay on the web |
| Live answers | Server-sent events, resumable from the last event | In use, on the Android emulator. To be tried on real phones |
| Stopping an answer | `POST /inference/runs/{user}/{run}/cancel` | In use |
| Running answers | `GET /inference/runs/{user}?status=active` | In use |
| Approvals and questions | `POST /inference/runs/{user}/{run}/resume` | In use. Those of background tasks not yet |
| Files, avatars, site icons | Normal calls that need the header | Ready when the app fetches them itself. A plain image address without the header fails |
| Voice | Transcription of a turn, spoken replies, WebRTC speaker | Connected, without WebRTC, which needs a native package |
| Sign-in | A one-time code for the app, below | Works with the local stack. In production it needs the verified link below, written and not released yet |
| Refreshing a session | `POST /auth/app/refresh`, the refresh token as a bearer | Ready |
| **Notifications** | `/notifications/{user}` and `…/device`, and messages through Firebase, below | Written on both sides, not released yet. An older platform answers 404 and the app says nothing of them |

## Sign-in

The identity provider refuses embedded web views, and the phone's browser does not share its cookies with the app. So the sign-in runs in the browser and ends with a one-time code for the app (RFC 8252 and PKCE). The bridge's side is documented there: `magenticx/docs/flows/authentication-and-session.md` § Phase 11.

```mermaid
sequenceDiagram
    participant A as App
    participant B as Phone's browser
    participant D as dialogue_bridge
    participant I as Identity provider
    A->>A: make a random verifier, keep it
    A->>B: open /auth/oidc/login (app sign-in, hash of the verifier)
    B->>D: start
    D->>I: the same sign-in as on the web
    I-->>D: identity proven
    D-->>B: redirect to the app with a one-time code
    B-->>A: opens the app
    A->>D: code + verifier
    D-->>A: access and refresh token
    A->>A: store in Keychain / Keystore
```

### The app's side

| Part | Where |
| --- | --- |
| Opening the browser, the verifier, the code | `src/features/auth/api.ts` |
| Tokens: kept, renewed one at a time, forgotten | `src/shared/session` (Keychain / Keystore; the web build keeps nothing) |
| Requests as the signed-in person | `authorized()` of `src/shared/session` |

The bridge opens the app only on an address from its own list, `APP_SIGN_IN_RETURNS`. The app names its entry:

| Name | Address | For |
| --- | --- | --- |
| `dev` | `magenticx-dev://sign-in` | The development build |
| `expo-go` | `exp://127.0.0.1:8081/--/sign-in` | Expo Go, started with `--localhost` |
| `web` | `http://localhost:8081/sign-in` | The app in a browser on the computer |
| `app-preview` | `https://agents.magenticx.com/app/preview/sign-in` | MX Preview, on real phones |
| `app` | `https://agents.magenticx.com/app/sign-in` | MX, from the store. Not in the bridge's list yet |

Each build's own entry is in `app.config.ts`, which also asks Android to verify the two `https` ones. The platform answers with `/.well-known/assetlinks.json`: our package names, each with the SHA-256 of the certificate that signs that build. For the store it is Google's, shown in the Play Console.

### What it guarantees

- The code is single use, lives 60 seconds, and is worthless without the verifier. Redis keeps its hash, never a token.
- The address that opens the app is fixed on the server, never read from the request. In production it is a verified `https` link: PKCE protects a caught code, but only a verified link stops another app from starting the sign-in itself. A custom scheme is for development only.
- Tokens never appear in a URL.
- Every request says which app and phone it comes from, in its `User-Agent`: `magenticX/1.0.0 (Android 16; Pixel 8)` (`src/shared/session/agent.ts`). The platform shows it in the person's list of devices, so the two shapes change together.
- Rotation and reuse detection stay as they are. The app refreshes one at a time and retries at once: a retry later than 30 seconds counts as theft and ends the session.
- "Log out everywhere" and account deletion work on app sessions exactly as on web ones. App sessions last as long as web ones (12 idle days, 20 at most). Records of ended sessions are pruned after 20 days, so a longer app session needs them kept as long as itself.

Stays on the web: signing in again for the secrets window, and linking another way to sign in.

### To decide

| Question | Today | Proposal |
| --- | --- | --- |
| How long a phone stays signed in | 12 idle days, 20 at most | 30 idle, 90 at most. Someone removed from the sign-in group keeps access until then, unless the account is deactivated |
| Links that open the app | None | Verified `https` only, which needs iOS 17.4 or newer |
| Accounts at a time | Several on the web | One in the first version |

## Notifications

The bridge sends straight to Firebase (FCM), without Expo's service. Android only for now.

```mermaid
sequenceDiagram
    participant A as App
    participant D as dialogue_bridge
    participant F as Firebase
    A->>F: after a yes: an address for this phone
    A->>D: PUT /notifications/{user}/device (address, language)
    D->>F: an answer is ready, or an agent needs the person
    F-->>A: Android shows it
    A->>A: a tap opens the conversation, or the request in it
```

| Call | Says |
| --- | --- |
| `PUT /notifications/{user}/device` `{token, language}` | Where this phone is. At every start, and when the address, the language or Android's permission changes. Belongs to the session, so it ends with it |
| `DELETE /notifications/{user}/device` | This phone lets none through |
| `GET /notifications/{user}` | `available`, `phones`, and four switches of the account: `questions` (all that waits for the person, wherever it is), and `answers`, `schedules`, `workflows` (what ended there, well or badly) |
| `PUT /notifications/{user}` | Any of the four switches, `true` or `false`. Only what is given changes. Answers with the same document |
| `POST /notifications/{user}/seen` `{conversation_id}` | The person has this conversation before them, read or heard: the bridge takes back what waits to be sent about it, and it is not unread any more on any device. The app takes the mark off its own row at once. Said when it comes to the front, when the app comes back to it, when an answer ends or something begins to wait there, and once more two seconds later. Never from the background. A guest's goes to the stand-in on the phone. A failed call is ignored |

What a message holds, all of it text:

| Field | Value | The app |
| --- | --- | --- |
| Title | The conversation's title, or the workflow's name. A private conversation has none. The owner chose it knowing that a locked screen shows it and that it passes through Google | |
| Body | A fixed sentence in the phone's language, never words of the conversation | |
| `kind` | `answer`, `needs_you`, `automation` | `needs_you` goes on to the request for approval. A kind it does not know opens the conversation |
| `conversationId` | Not for a workflow | Opens it. Also the tag, on Android's side and as `data.tag`: a newer message takes the older one's place, and opening the conversation removes it |
| `targetKind`, `targetId` | `run`, `task` or `workflow`, and its id. A scheduled task is a `run` | Finds the request |
| `scheduleId` | Only when a schedule wrote there by itself | Shows it even with that conversation in front |
| `workflowId` | With `targetKind` `workflow`, whose `targetId` is the run. Also the tag | Opens `/workflows/{workflowId}/runs/{targetId}` in the browser: the app has no screen for workflows |
| Channel | `conversations` | Opened by the app, high importance |

- What comes in a message is untrusted: ids are checked before anything opens (`src/shared/push/message.ts`).
- The app hides a message for the conversation in front, unless a schedule wrote it. The bridge sends about a conversation after ten seconds, and only if no screen has said `seen`; about a schedule or a workflow at once.
- Signing out also ends the address on the phone, for when the platform did not hear of it.
- The address is never logged. Whoever has it can send to the phone.
