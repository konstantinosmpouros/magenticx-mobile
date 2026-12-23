# voice

A spoken conversation, whoever's face is on the screen. How it works: [overview](../../../docs/architecture/overview.md#voice).

| File | Role |
| --- | --- |
| `useVoiceSession.ts` | The call for as long as its screen is in front |
| `useVoice.ts` | The conversation: listening, thinking, speaking, waiting |
| `microphone.ts` `level.ts` | One spoken turn at a time, or all until it is enough, and how loud it is |
| `speaker.ts` | An answer, piece by piece |
| `useDictation.ts` | A message said instead of written |
| `useReading.ts` | A written answer read aloud |
| `api.ts` | What was said, and how an answer sounds |
| `awake.ts` | The screen stays on while somebody talks or listens |
| `pcm.ts` `caption.ts` `files.ts` | Samples to WAV, the sentence being heard, the sound's file |
