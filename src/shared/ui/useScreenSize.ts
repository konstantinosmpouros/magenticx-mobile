/** The size of the whole screen, with the parts under the system bars. */
import { Platform, useWindowDimensions } from "react-native";
import { useSafeAreaFrame } from "react-native-safe-area-context";

export function useScreenSize(): { width: number; height: number } {
  // On Android the window's height can leave out the system bars. The frame has them, but on
  // the web it is measured before the page has a height, and stays at zero.
  const frame = useSafeAreaFrame();
  const page = useWindowDimensions();
  const { width, height } = Platform.OS === "web" ? page : frame;
  return { width, height };
}
