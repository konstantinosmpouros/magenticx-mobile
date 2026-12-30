/** Files the platform keeps: their pictures to look at, their words to read, and the files themselves on the phone. */
import { File, Paths } from "expo-file-system";
import { useEffect, useState } from "react";

import { ATTACHMENTS_BASE_PATH } from "@/core";
import { asAddress, authorized, download, useSession } from "@/shared/session";

import { safeName } from "./name";

/** A file of a message, by the names the platform knows it with. */
export type StoredFile = {
  id: string;
  /** What it is kept under. It has none until it is ready. */
  blobId: string;
  conversationId: string;
  messageId: string;
  name: string;
  mime: string;
};

const address = (kind: string, ...names: string[]) =>
  [`${ATTACHMENTS_BASE_PATH}/${kind}`, useSession.getState().user?.id ?? "", ...names]
    .map((part, index) => (index === 0 ? part : encodeURIComponent(part)))
    .join("/");
const pathOf = ({ conversationId, messageId, blobId }: StoredFile) =>
  address("download", conversationId, messageId, blobId);

/** Its picture, or that of its first page, no wider than this. */
export const smallPictureOf = (fileId: string, width: number): string =>
  `${address("thumbnail", fileId)}?kind=image&w=${width}`;

/** Small pictures already brought. The oldest one makes room. */
const pictures = new Map<string, string>();
const KEPT = 80;

/** Those on their way: ten steps with one server's logo ask for it once. */
const coming = new Map<string, Promise<string>>();

function bringPicture(path: string): Promise<string> {
  const asked = coming.get(path);
  if (asked) return asked;
  const bringing = authorized(path)
    .then(asAddress)
    .then((address) => {
      if (pictures.size >= KEPT) pictures.delete([...pictures.keys()][0]);
      pictures.set(path, address);
      return address;
    })
    .finally(() => coming.delete(path));
  coming.set(path, bringing);
  return bringing;
}

/** A small picture of something, as an address to show. `undefined` until it is here, `null` when there is none. */
export function useSmallPicture(path: string | null): string | null | undefined {
  const [brought, setBrought] = useState<{ path: string; address: string | null }>();
  const known = path ? pictures.get(path) : null;
  useEffect(() => {
    if (!path || known) return;
    let here = true;
    bringPicture(path).then(
      (address) => here && setBrought({ path, address }),
      () => here && setBrought({ path, address: null }),
    );
    return () => {
      here = false;
    };
  }, [path, known]);
  if (known !== undefined) return known;
  return brought?.path === path ? brought.address : undefined;
}

export const bringText = async (file: StoredFile): Promise<string> =>
  (await authorized(pathOf(file))).text();

/** The file itself, in the phone's own passing storage. Its address there. */
export async function bringFile(file: StoredFile): Promise<string> {
  const response = await authorized(pathOf(file));
  return keep(file.name, new Uint8Array(await response.arrayBuffer()));
}

/** The same for one that may be very large, by its path on the platform. */
export async function bringLarge(name: string, path: string): Promise<string> {
  const file = new File(Paths.cache, safeName(name));
  await download(path, file);
  return file.uri;
}

/** Put something in the phone's own passing storage, to hand it over. */
export function keep(name: string, content: string | Uint8Array): string {
  const file = new File(Paths.cache, safeName(name));
  file.create({ overwrite: true });
  file.write(content);
  return file.uri;
}
