# Releasing

Builds run in Expo's cloud (EAS), iPhone builds included, so no Mac is needed. Nothing here has been set up yet.

## Accounts

| Account | Needed for | Cost |
| --- | --- | --- |
| Expo | Any cloud build | Free to start |
| Google Play | The Play Store | $25 once |
| Apple Developer | Installing on an iPhone, TestFlight, the App Store | $99 a year |

The owner creates them and signs in. Signing keys stay with EAS and never enter git.

## Build profiles (`eas.json`)

| Profile | For | Talks to |
| --- | --- | --- |
| `development` | Working on the app, with live reload | The local stack |
| `preview` | Trying it on real phones before a release | agents.magenticx.com |
| `production` | The stores | agents.magenticx.com |

```bash
npx eas-cli@latest build --profile preview --platform android
```

## Before a store release

1. `npm run core:sync`, then `npm run check`.
2. Raise `version` in `app.config.ts`. EAS counts the build number.
3. Try the preview build on an iPhone and an Android phone.
4. Build `production` and submit.

## Good to know

- **The id `com.magenticx.app` is permanent** once the app is published.
- **Apple may ask for another way to sign in.** An app that signs people in with a third party must also offer one that keeps their email private, such as Sign in with Apple. Business apps that need an existing company account are excused (App Store guideline 4.8). To settle before the first submission.
- Both stores ask for a privacy policy and for account deletion from inside the app. The platform already supports deletion.
- The stores review the app, and people update late. The platform must keep supporting the versions already on phones.
