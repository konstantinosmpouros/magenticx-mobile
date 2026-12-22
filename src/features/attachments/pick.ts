/** The phone's own ways to choose a file. Each answers with what was chosen, or nothing. */
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";

import { MAX_FILES, type PickedFile } from "@/shared/attachments";

type Picked = Omit<PickedFile, "id">[];
export type FileSource = "photos" | "camera" | "files";

const fromImages = ({ assets }: ImagePicker.ImagePickerResult): Picked =>
  (assets ?? []).map(({ uri, fileName, fileSize, mimeType }) => ({
    uri,
    name: fileName ?? uri.slice(uri.lastIndexOf("/") + 1),
    size: fileSize,
    mime: mimeType,
    image: true,
  }));

async function photos(): Promise<Picked> {
  return fromImages(
    await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_FILES,
    }),
  );
}

async function camera(): Promise<Picked | "refused"> {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) return "refused";
  return fromImages(await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 }));
}

async function files(): Promise<Picked> {
  const { assets } = await DocumentPicker.getDocumentAsync({ multiple: true });
  return (assets ?? []).map(({ uri, name, size, mimeType }) => ({
    ...{ uri, name, size, mime: mimeType },
    image: mimeType?.startsWith("image/") ?? false,
  }));
}

export const pickFrom: Record<FileSource, () => Promise<Picked | "refused">> = {
  photos,
  camera,
  files,
};
