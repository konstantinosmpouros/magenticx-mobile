# Platform contract

What the app uses of the platform, checked against `magenticx` at `3bb79388`. Work listed as missing happens in that repo.

| Need | Today | For the app |
| --- | --- | --- |
| Reaching it | The app calls the same public address as the web, `https://agents.magenticx.com`. Checked on 2026-12-22 with an app's user agent: Cloudflare lets it through and the bridge answers in JSON. **Nothing new opens on the server** | Ready |
| Calling the API | The bridge accepts `Authorization: Bearer`, and asks no CSRF token of a request with a bearer and no session cookie | Ready, except that the request budget reads only the cookie, so phones behind one carrier address would share one budget |
| Live answers | Server-sent events, resumable from the last event | Ready. To be tried on real phones |
| Approvals | A normal API call resumes the run | Ready |
| Files, avatars, site icons | Normal calls that need the header | Ready when the app fetches them itself. A plain image address without the header fails |
| Voice | Dictation upload, spoken replies, WebRTC speaker | API ready. WebRTC needs a native package |
| **Sign-in** | Ends in browser cookies | **Missing** |
| **Refreshing a session** | Reads the refresh token only from a cookie | **Missing** |
| **Notifications** | None (platform plan 04, not started) | **Missing** |

## Sign-in

The identity provider refuses embedded web views, and the phone's browser does not share its cookies with the app. The bridge therefore needs a way to hand its tokens to the app safely. Proposal, following RFC 8252 (native apps) and PKCE:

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

### What changes on the bridge

A proposal, checked against the code, waiting for the owner's yes. It adds to what exists: no migration, no new host, and the web keeps its cookies.

| Endpoint (`/api/v1/auth`) | Change | Result |
| --- | --- | --- |
| `GET /oidc/login` | Takes the app's name from a fixed list and the hash of the verifier | The same sign-in as on the web |
| `GET /oidc/callback` | For an app sign-in, ends before any session cookie is set | Opens the app with a one-time code |
| `POST /app/token` | New: code + verifier | Access and refresh token |
| `POST /app/refresh` | New: the refresh token as a bearer | A new pair, no cookies |
| `POST /logout` | Also accepts a refresh token | The session ends even when the access token has expired |

### What it must guarantee

- The code is single use, lives 60 seconds, and is worthless without the verifier. Redis keeps its hash, never a token.
- The address that opens the app is fixed on the server, never read from the request. In production it is a verified `https` link: PKCE protects a caught code, but only a verified link stops another app from starting the sign-in itself. A custom scheme is for development only.
- Tokens never appear in a URL.
- Rotation and reuse detection stay as they are. The app refreshes one at a time and retries at once: a retry later than 30 seconds counts as theft and ends the session.
- "Log out everywhere" and account deletion work on app sessions exactly as on web ones. Records of ended sessions are pruned after 20 days today, so a longer app session needs them kept as long as itself.

Stays on the web: signing in again for the secrets window, and linking another way to sign in.

### To decide

| Question | Today | Proposal |
| --- | --- | --- |
| How long a phone stays signed in | 12 idle days, 20 at most | 30 idle, 90 at most. Someone removed from the sign-in group keeps access until then, unless the account is deactivated |
| Links that open the app | None | Verified `https` only, which needs iOS 17.4 or newer |
| Accounts at a time | Several on the web | One in the first version |

## Notifications

The platform's plan 04 describes a notification service with several channels (web push, email, inbox). Phone push is one more channel: a table of device tokens per user, removed on logout, and a sender. The message carries an id and a kind, never the content.
