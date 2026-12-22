# Platform contract

What the app uses of the platform, checked against `magenticx` at `3bb79388`. Work listed as missing happens in that repo.

| Need | Today | For the app |
| --- | --- | --- |
| Calling the API | The bridge accepts `Authorization: Bearer`, and asks no CSRF token of a request with a bearer and no session cookie | Ready |
| Live answers | Server-sent events, resumable from the last event | Ready. To be tried on real phones |
| Approvals | A normal API call resumes the run | Ready |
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

What it must guarantee:

- The code is single use, lives about a minute, and is worthless without the verifier. Another app that catches the link gets nothing.
- The address that opens the app is fixed on the server, never read from the request. In production it is a verified `https` link, not a custom scheme.
- Tokens never appear in a URL.
- Refresh takes the token from the request itself and answers with the new pair, without setting cookies. Rotation and reuse detection stay as they are.
- Logout, "log out everywhere" and account deletion work on app sessions exactly as on web ones.

Sessions today: the access token lasts 8 hours, the refresh token 12 idle days and at most 20 days. People expect a phone to stay signed in for longer, so the limit for app sessions needs a decision.

## Notifications

The platform's plan 04 describes a notification service with several channels (web push, email, inbox). Phone push is one more channel: a table of device tokens per user, removed on logout, and a sender. The message carries an id and a kind, never the content.
