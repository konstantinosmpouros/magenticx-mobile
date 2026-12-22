# stage

The 3D characters of the avatar mode, as one small web page the app shows in a transparent WebView (`src/features/avatar/components/AvatarStage.tsx`). It runs on its own thread, so the fur never slows the voice down.

| Path | What it is |
| --- | --- |
| `engine/` | The platform's own characters: `agentic_ui/src/features/avatar/lib/engine` at `81306d99`, branch `feat/voice-avatar`. One addition: `Avatar.spin`. When that branch is merged, `core:sync` takes over |
| `solo.ts` | The phone's stage: one character, large, on a calm ground |
| `main.ts` | What the app says to it and what it answers |

`npm run stage:build` packs it into `assets/avatar/stage.html`, with nothing to load from outside. The models (`assets/avatar/*.glb`) are sent in by the app when a character first appears.
