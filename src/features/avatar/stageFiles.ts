/** The stage's page and the characters' models, read from the app itself. */
import { Asset } from "expo-asset";
import { File } from "expo-file-system";

const read = async (module: number) => {
  const [asset] = await Asset.loadAsync(module);
  if (!asset.localUri) throw new Error("A file of the app is missing");
  return new File(asset.localUri);
};

export const readPage = async () => (await read(require("@/assets/avatar/stage.html"))).text();
export const readModel = async (module: number) => (await read(module)).base64();
