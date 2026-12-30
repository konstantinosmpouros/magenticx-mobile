# stage

The 3D characters of the avatar mode, as one small web page the app shows in a transparent WebView (`src/features/avatar/components/AvatarStage.tsx`). It runs on its own thread, so the fur never slows the voice down.

| Path | What it is |
| --- | --- |
| `engine/` | The platform's own characters: `agentic_ui/src/features/avatar/lib/engine` at the release `agentic_ui v1.3.72`. Two changes: `Avatar.spin`, and the signs stand further out, clear of the fur (`effects.ts`) |
| `solo.ts` | The phone's stage: one character, large, on a calm ground |
| `main.ts` | What the app says to it and what it answers |

`npm run stage:build` packs it into `assets/avatar/stage.html`, with nothing to load from outside. The characters are made in code (`engine/body.ts`), so there is no model to send in.
