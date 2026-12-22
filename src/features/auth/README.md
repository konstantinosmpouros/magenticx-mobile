# auth

Signing in, staying signed in, signing out, more than one account.

- The sign-in happens in the phone's own browser, never in a web view, and the app never sees a password.
- Tokens live in the Keychain / Keystore (`expo-secure-store`), nowhere else.
- **Today only the screen is real.** `api.ts` is a stand-in that always says yes, and the session lives in memory. The bridge's part is planned in `docs/architecture/platform-contract.md` § Sign-in.
- The screen shows two ways in, the ones the platform has today. The real list comes from `GET /auth/config`, and may hold one or more than two.
