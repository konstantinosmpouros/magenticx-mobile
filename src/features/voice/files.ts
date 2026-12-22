/** The player wants a file. Nothing is kept after it was heard. */
import { File, Paths } from "expo-file-system";

let count = 0;

export function writeSound(bytes: Uint8Array): string {
  const file = new File(Paths.cache, `voice-${Date.now()}-${(count += 1)}.mp3`);
  file.create({ overwrite: true });
  file.write(bytes);
  return file.uri;
}

export function dropSound(uri: string): void {
  try {
    new File(uri).delete();
  } catch {
    // Already gone, which is what was wanted.
  }
}
