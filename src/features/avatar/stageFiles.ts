/** The stage's page, read from the app itself. */
import { Asset } from "expo-asset";
import { File } from "expo-file-system";

export const readPage = async () => {
  const [asset] = await Asset.loadAsync(require("@/assets/avatar/stage.html"));
  if (!asset?.localUri) throw new Error("A file of the app is missing");
  return new File(asset.localUri).text();
};
