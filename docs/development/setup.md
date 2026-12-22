# Setup

## Once

1. **Node 22.13 or newer.** With nvm on Windows: `nvm install 22`, then `nvm use 22`. This switches Node for the whole computer; `nvm use 20.17.0` goes back.
2. `npm install`
3. Copy `.env.example` to `.env`.

## See the app

| Way | Good for | Needs |
| --- | --- | --- |
| **Expo Go** on your phone | Screens and design, from day one | The Expo Go app. `npm start`, scan the code, same Wi-Fi |
| **Browser** | A quick look | `npm start`, then `w` |
| **Development build** | Sign-in, notifications, voice | An Expo account and a cloud build ([releasing.md](releasing.md)), or Android Studio |
| **Android emulator** | Working without a phone | Android Studio |
| **iPhone simulator** | | A Mac |

Expo Go holds only Expo's own native parts. Sign-in and push on Android do not work in it, so a development build comes with the first feature that needs one.

## With the local platform

Start the platform's Docker stack (`http://localhost:8050`). On a phone, `localhost` is the phone itself:

- **Android on USB:** `adb reverse tcp:8050 tcp:8050`, and `localhost:8050` on the phone reaches the computer. Sign-in needs this too, because the identity provider allows plain http only for `localhost`.
- **Android emulator:** the same command.
- **iPhone:** use the preview build against `agents.magenticx.com`.

## Before you say it is done

```bash
npm run check
```

After a change to packages: `npx expo install --check` and `npx expo-doctor`.
