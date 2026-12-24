/** Hands a file to the phone: to open it in another app, keep it, or send it on. */
import { File, Paths } from "expo-file-system";
import { isAvailableAsync, shareAsync } from "expo-sharing";

import { safeName } from "./name";

type Handed = { name: string; uri: string; mime?: string };

export {
  bringFile,
  bringLarge,
  bringText,
  keep,
  smallPictureOf,
  useSmallPicture,
  type StoredFile,
} from "./remote";

/** False when it could not be opened. */
export async function handOver({ name, uri, mime }: Handed): Promise<boolean> {
  let copy: File | null = null;
  try {
    if (!(await isAvailableAsync())) return false;
    let address = uri;
    if (uri.startsWith("data:")) {
      copy = new File(Paths.cache, safeName(name));
      copy.create({ overwrite: true });
      copy.write(uri.slice(uri.indexOf(",") + 1), { encoding: "base64" });
      address = copy.uri;
    }
    await shareAsync(address, { mimeType: mime, dialogTitle: name });
    return true;
  } catch {
    return false;
  }
}
