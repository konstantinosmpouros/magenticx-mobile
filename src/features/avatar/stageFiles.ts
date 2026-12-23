/** The stage's page, read from the app itself. */
import { Asset } from "expo-asset";
import { File } from "expo-file-system";

const read = async () => {
  const [asset] = await Asset.loadAsync(require("@/assets/avatar/stage.html"));
  if (!asset?.localUri) throw new Error("A file of the app is missing");
  return new File(asset.localUri).text();
};

let page: Promise<string> | null = null;

/** Read once: coming back is then quicker. A reading that failed is tried again. */
export const readPage = () =>
  (page ??= read().catch((problem: unknown) => {
    page = null;
    throw problem;
  }));
