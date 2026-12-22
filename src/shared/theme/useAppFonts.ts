/** Loads the app's typeface. True once text can be drawn, also when loading failed: the system font then stands in. */
import { Geologica_400Regular } from "@expo-google-fonts/geologica/400Regular";
import { Geologica_500Medium } from "@expo-google-fonts/geologica/500Medium";
import { Geologica_600SemiBold } from "@expo-google-fonts/geologica/600SemiBold";
import { useFonts } from "expo-font";

import { fonts } from "./tokens";

export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    [fonts.regular]: Geologica_400Regular,
    [fonts.medium]: Geologica_500Medium,
    [fonts.semibold]: Geologica_600SemiBold,
  });
  return loaded || error !== null;
}
