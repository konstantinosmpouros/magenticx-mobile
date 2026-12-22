# voice

Talking with an agent, with the pet as the face of the conversation. How it works: [overview](../../../docs/architecture/overview.md#voice).

| File | Role |
| --- | --- |
| `useVoice.ts` | The conversation: listening, thinking, speaking, waiting |
| `microphone.ts` | One spoken turn at a time |
| `speaker.ts` | An answer, piece by piece |
| `api.ts` | What was said, and how an answer sounds |
| `pcm.ts` `caption.ts` `files.ts` | Samples to WAV, the sentence being heard, the sound's file |
