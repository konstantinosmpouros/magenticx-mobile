# auth

Signing in, staying signed in, signing out, more than one account.

- The sign-in happens in the phone's own browser, never in a web view.
- Tokens live in the Keychain / Keystore (`expo-secure-store`), nowhere else.
- Blocked on the bridge: see `docs/architecture/platform-contract.md` § Sign-in.
