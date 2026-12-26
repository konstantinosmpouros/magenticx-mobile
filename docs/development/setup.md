# Setup

## Once

1. **Node 22.13 or newer.** With nvm on Windows: `nvm install 22`, then `nvm use 22`. This switches Node for the whole computer; `nvm use 20.17.0` goes back.
2. `npm install`
3. Copy `.env.example` to `.env`.

## See the app

| Way | Good for | Needs |
| --- | --- | --- |
| **Expo Go** on your phone | Screens and design, from day one | The Expo Go app. `npm start`, scan the code, same Wi-Fi |
| **Browser** | A quick look, and sign-in with the local platform | `npm run web:local`, then open `http://localhost:8081` |
| **Development build** | Notifications, real-time voice | An Expo account and a cloud build ([releasing.md](releasing.md)), or Android Studio |
| **Android emulator** | Working without a phone | The Android SDK's emulator, with or without Android Studio |
| **iPhone simulator** | | A Mac |

Expo Go holds only Expo's own native parts. Notifications from the platform do not reach it, so the app does not offer them there. They need a build of our own, with the path of Firebase's `google-services.json` in `GOOGLE_SERVICES_FILE` ([releasing.md](releasing.md)).

## With the local platform

Start the platform's Docker stack (`http://localhost:8050`). On a phone, `localhost` is the phone itself:

- **Android on USB, or the emulator:** `adb reverse tcp:8050 tcp:8050` and `adb reverse tcp:8081 tcp:8081`, then `npx expo start --localhost --android`. `localhost` on the phone then reaches the computer. Sign-in needs exactly this, because the identity provider allows plain http only for `localhost`, and the bridge returns to Expo Go only at `127.0.0.1:8081`.
- **Rings around the pet's light in the emulator** are the emulator's window, not the app: made smaller than the phone, it loses the darkest tones. Put `VulkanNativeSwapchain = on` in `~/.android/advancedFeatures.ini` and start it again. `adb exec-out screencap -p` shows what the phone itself draws.
- **Voice does not hear you in the emulator:** it gives the phone silence unless it is started with `-allow-host-audio`. It then uses the computer's default microphone. In Android Studio: Extended controls, Microphone, "Virtual microphone uses host audio input".
- **iPhone:** the screens work in Expo Go. Sign-in does not reach the local platform; it needs a build against `agents.magenticx.com`.
- **Browser:** nothing to set up. The page itself goes to sign in and comes back, and a reload asks for a sign-in again, because a browser has no safe place for the tokens.

## Before you say it is done

```bash
npm run check
```

After a change to packages: `npx expo install --check` and `npx expo-doctor`.
