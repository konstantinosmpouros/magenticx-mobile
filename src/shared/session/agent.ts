/** How the app names itself and its phone to the platform, for the person's own list of devices. */
import Constants from "expo-constants";
import { Platform } from "react-native";

/** A header carries plain letters only, and the platform reads the brackets and the semicolon. */
const plain = (text: string) =>
  text
    .replace(/[^\x20-\x7e]|[();]/g, " ")
    .replace(/ +/g, " ")
    .trim();

function phone(): string[] {
  if (Platform.OS === "android") {
    const { Release, Model } = Platform.constants;
    return [`Android ${Release}`, Model];
  }
  if (Platform.OS === "ios") return [`iOS ${Platform.Version}`, Platform.isPad ? "iPad" : "iPhone"];
  return [Platform.OS];
}

/** `magenticX/1.0.0 (Android 16; Pixel 8)`: the shape the platform reads (`engine/account/devices.py`). */
export const AGENT = `magenticX/${Constants.expoConfig?.version ?? "0"} (${phone().map(plain).join("; ")})`;
