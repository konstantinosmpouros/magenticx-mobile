# Releasing

Android goes to Google Play, and to nowhere else. iPhone waits.

## Android

```mermaid
flowchart LR
    A["develop goes into main"] --> B["GitHub: checks"] --> C["GitHub: builds the app"] -. "not set up yet" .-> D["Google Play<br/>internal testing"] -.-> E["phones, by themselves"]
```

The `android` job of `.github/workflows/ci.yml` writes the native project from `app.config.ts` and builds the bundle Google Play takes (`.aab`), as `production`. The run's number is the build's number. The file stays two weeks with the run.

**A push to `main` is a release**, built for every phone. Nothing is worked on there:

| Branch | Holds | GitHub |
| --- | --- | --- |
| `feat/…`, `fix/…`, `chore/…` | One change, cut from `develop` | Checks its pull request |
| `develop` | The finished changes together. Conflicts are resolved here | Checks every push |
| `main` | What people get. Receives only `develop` | Checks, builds and signs the app |

### Versions

No two releases share a version: a push to `main` whose version is not above the last one fails before anything is built. The number is written once, in `package.json`.

| Version | When |
| --- | --- |
| `0.2.0`, `0.3.0`… | Testing: something new |
| `0.1.1`, `0.1.2`… | Fixes alone |
| `1.0.0` | The first public release |

In Google Play a release is named `magenticX 0.1.0 (7)`: the version, and the build's number, which GitHub counts.

The native libraries take most of the time and change only with `package-lock.json`. ccache and Gradle's cache keep them, so the first build after an upgrade is the slow one.

It is signed with our **upload key**, which tells Google that the file is ours. The key lives only in the `google-play` environment of the repository (`UPLOAD_KEYSTORE`, a PKCS12 file in base64, and `UPLOAD_KEY_PASSWORD`), which gives it to `main` alone. No copy is kept elsewhere: Google keeps the key that signs what phones install, and replaces a lost upload key.

The **notifications** come from the Firebase project `magenticx-150a7`. Its `google-services.json` names it to the app and is in the same environment, as `GOOGLE_SERVICES`; the build stops without it. It is not a secret, since it is inside every app we ship, but a Google key in a public repository only brings alarms. The key that *sends* messages is the platform's and never comes here.

### What remains, in order

1. The first build is uploaded by hand to **internal testing**: up to 100 people by email, no waiting.
2. Google Play then shows the SHA-256 of its certificate. It goes in the platform's `/.well-known/assetlinks.json`, together with `APP_SIGN_IN_RETURNS=app=https://agents.magenticx.com/app/sign-in` on the bridge. Until then nobody can sign in ([platform-contract.md](../architecture/platform-contract.md)).
3. GitHub gets access to upload the next ones by itself, without a stored key (workload identity).

### Before it is public

- A closed test with at least 12 people for 14 days in a row. Google asks it of new personal accounts.
- The Data safety form, the content rating, and an account that Google's reviewers can sign in with.

### The demo

Testers are strangers, and only people we add can sign in. So a testing version (`0.…`) has "Try it without an account" on the sign-in screen: ready questions with ready answers, voice and avatar, all on the phone (`src/shared/demo`). The `android` job turns it on by itself (`EXPO_PUBLIC_DEMO=1`), and from `1.0.0` it is not in the app.

- Google's reviewers have an account of their own. It is never given to testers.
- Tell Google, when asking for production, that testers came in through the demo.

### What Google Play asks of the app

| Rule | Where |
| --- | --- |
| Reporting a bad AI answer without leaving the app | Reporting a conversation |
| Terms and privacy policy in the app | The sign-in screen, and Settings → Help |
| Deleting the account | Settings → Account, which opens the platform |
| Android 16 (API 36) as the target | Expo's default |
| Saying what is collected | The Data safety form. Notifications add the phone's address at Google (a device identifier), for people who sign in and allow them |

## iPhone

Needs an Apple Developer account ($99 a year), and Expo's cloud (EAS) in place of a Mac. The profiles are in `eas.json`; nothing is set up.

Apple may ask for another way to sign in: an app that signs people in with a third party must also offer one that keeps their email private, such as Sign in with Apple. Business apps that need an existing company account are excused (App Store guideline 4.8).

## Before a release

1. `npm run core:sync`, then `npm run check`.
2. On `develop`, raise the version: `npm version <x.y.z> --no-git-tag-version`.
3. Try it on a real phone.
4. Merge `develop` into `main` and push.

## Good to know

- **The id `com.magenticx.app` is permanent** once the app is uploaded.
- People update late. The platform must keep supporting the versions already on phones.
