# avatar

The third way to be with an agent: the same call as in voice, with a living character instead of the pet.

- **Nubo, Umbro, Petro, Lumo** (`characters.ts`), each with its colours, hats and glasses, kept in the preferences.
- They live in `stage/` (see its README), shown by `AvatarStage.tsx` in a transparent WebView.
- The two controls, the words and the cards are voice's own: `src/shared/ui/call`. Nothing about a call is decided here.
