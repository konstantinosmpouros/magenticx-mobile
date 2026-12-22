# auth

Signing in, staying signed in, signing out.

- The sign-in happens in the phone's own browser, never in a web view, and the app never sees a password.
- The app trades the browser's one-time code, and a secret only it knows, for its tokens (`api.ts`). They live in the Keychain / Keystore (`shared/session`), nowhere else.
- Works with the local platform. Production waits for a verified link (`docs/architecture/platform-contract.md` § Sign-in).
- The screen shows two ways in, the ones the platform has today. `GET /auth/config` says which of them this platform offers. One, or more than two, need their own drawing.
