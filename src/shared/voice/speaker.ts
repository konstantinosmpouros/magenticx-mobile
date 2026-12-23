/** Says an answer, piece by piece: the next piece is made while the one before it is heard. */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";

import { dropSound } from "./files";

type Piece = { text: string; sound: Promise<string | null> };

export type SpeakerEvents = {
  /** What is being said, and how much of it was, 0..1. */
  onWords: (text: string, said: number) => void;
  /** Everything was said. */
  onIdle: () => void;
};

export function createSpeaker(make: (text: string) => Promise<string | null>) {
  let player: AudioPlayer | null = null;
  let queue: Piece[] = [];
  /** The piece being fetched or heard. */
  let now: Piece | null = null;
  /** The piece the player has. What it still tells about an older one counts for nothing. */
  let playing: Piece | null = null;
  let events: SpeakerEvents = { onWords: () => undefined, onIdle: () => undefined };

  const drop = (piece: Piece) => void piece.sound.then((uri) => uri && dropSound(uri));

  const next = async (): Promise<void> => {
    const piece = queue.shift() ?? null;
    now = piece;
    if (!piece) return events.onIdle();
    const uri = await piece.sound;
    // Silenced while it was on its way: whoever did it dropped the sound.
    if (now !== piece) return;
    if (!uri) return next();
    if (!player) {
      player = createAudioPlayer(null, { updateInterval: 200 });
      player.addListener("playbackStatusUpdate", (status) => {
        if (!now || now !== playing) return;
        // A sound that cannot be played never ends, and the call would wait for it for ever.
        if (status.didJustFinish || status.error) {
          playing = null;
          drop(now);
          void next();
        } else if (status.playing && status.duration > 0)
          events.onWords(now.text, status.currentTime / status.duration);
      });
    }
    events.onWords(piece.text, 0);
    playing = piece;
    player.replace({ uri });
    player.play();
  };

  return {
    listenTo: (listener: SpeakerEvents) => {
      events = listener;
    },
    /** The phone's sound belongs to the voice: it is heard with the ringer off, and other apps wait. */
    prepare: () =>
      setAudioModeAsync({
        ...{ allowsRecording: false, playsInSilentMode: true, interruptionMode: "doNotMix" },
      }),
    busy: () => now !== null || queue.length > 0,
    say: (text: string) => {
      const piece = { text, sound: make(text).catch(() => null) };
      queue.push(piece);
      if (!now) void next();
    },
    silence: () => {
      if (now) drop(now);
      queue.forEach(drop);
      queue = [];
      now = null;
      player?.pause();
    },
    close: () => {
      const done = player;
      player = null;
      // `remove` only takes it off a list: without `release` it keeps its decoder until who knows when.
      done?.remove();
      // Its last piece ends in a word from the player itself, which must be back from it first.
      setTimeout(() => done?.release());
    },
  };
}
