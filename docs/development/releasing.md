# Releasing

Android goes to Google Play, and to nowhere else. iPhone waits.

## Android

```mermaid
flowchart LR
    A["push to main"] --> B["GitHub: checks"] --> C["GitHub: builds the app"] -. "not set up yet" .-> D["Google Play<br/>internal testing"] -.-> E["phones, by themselves"]
```

The `android` job of `.github/workflows/ci.yml` writes the native project from `app.config.ts` and builds the bundle Google Play takes (`.aab`), as `production`. The run's number is the build's number. The file stays two weeks with the run.

| Started by | Built for |
| --- | --- |
| A push to `main` | Today's phones (`arm64-v8a`), to be quick |
| Hand: GitHub → Actions → CI → Run workflow | Every phone. **A release is always this one** |

The native libraries take most of the time and change only with `package-lock.json`. ccache and Gradle's cache keep them, so the first build after an upgrade is the slow one.

Until the Google Play account exists it is signed with the public debug key: it proves that the app builds, and cannot be uploaded.

### What remains, in order

1. The owner opens a **personal** Google Play account ($25 once), and verifies their identity and a real phone (Android 10 or later). Google shows the owner's legal name, country and developer email in public.
2. An **upload key** is made. It goes to the repository's secrets, never into git. Google keeps the key that signs the app itself, and replaces a lost upload key.
3. The first build is uploaded by hand to **internal testing**: up to 100 people by email, no waiting.
4. Google Play then shows the SHA-256 of its certificate. It goes in the platform's `/.well-known/assetlinks.json`, together with `APP_SIGN_IN_RETURNS=app=https://agents.magenticx.com/app/sign-in` on the bridge. Until then nobody can sign in ([platform-contract.md](../architecture/platform-contract.md)).
5. GitHub gets access to upload the next ones by itself, without a stored key (workload identity).

### Before it is public

- A closed test with at least 12 people for 14 days in a row. Google asks it of new personal accounts.
- The Data safety form, the content rating, and an account that Google's reviewers can sign in with.

### What Google Play asks of the app

| Rule | Where |
| --- | --- |
| Reporting a bad AI answer without leaving the app | Reporting a conversation |
| Terms and privacy policy in the app | The sign-in screen, and Settings → Help |
| Deleting the account | Settings → Account, which opens the platform |
| Android 16 (API 36) as the target | Expo's default |

## iPhone

Needs an Apple Developer account ($99 a year), and Expo's cloud (EAS) in place of a Mac. The profiles are in `eas.json`; nothing is set up.

Apple may ask for another way to sign in: an app that signs people in with a third party must also offer one that keeps their email private, such as Sign in with Apple. Business apps that need an existing company account are excused (App Store guideline 4.8).

## Before a release

1. `npm run core:sync`, then `npm run check`.
2. Raise `version` in `app.config.ts`.
3. Try it on a real phone.

## Good to know

- **The id `com.magenticx.app` is permanent** once the app is uploaded.
- People update late. The platform must keep supporting the versions already on phones.
