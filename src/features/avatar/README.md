# avatar

The third way to be with an agent: the same call as in voice, with a living character instead of the pet.

- **24 small furry ones** (`characters.ts`), each with its hats and glasses, kept in the preferences.
- They live in `stage/` (see its README), shown by `AvatarStage.tsx` in a transparent WebView. Until the first frame is drawn, and on a phone without 3D, a picture stands in the same place (`standing.ts`).
- The two controls, the words and the cards are voice's own: `src/shared/ui/call`. Nothing about a call is decided here.
