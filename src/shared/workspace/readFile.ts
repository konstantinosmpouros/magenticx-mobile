/** A chosen file's bytes, as the platform takes them. */
import { File } from "expo-file-system";

export const readBase64 = (uri: string): Promise<string> => new File(uri).base64();
