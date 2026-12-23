/** The person in a circle: their photo, or their initials where there is none. */
import { Image, StyleSheet, View } from "react-native";

import { usePhoto } from "@/shared/session";
import type { TextVariant } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";

/** The first letters of the first two words, as the platform has them. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).slice(0, 2);
  return words.map((word) => (Array.from(word)[0] ?? "").toUpperCase()).join("");
}

/** The letters' size from the type scale, by the circle's. */
const letters = (size: number): TextVariant => (size < 60 ? "label" : "title");

export function Face({ name, size }: { name: string; size: number }) {
  const { colors } = useTheme();
  const photo = usePhoto();
  const circle = { width: size, height: size, borderRadius: size / 2 };
  // The name always stands beside it, so a screen reader has nothing to say here.
  if (photo) return <Image accessible={false} source={{ uri: photo }} style={circle} />;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.letters, circle, { backgroundColor: colors.ink }]}
    >
      <Txt variant={letters(size)} color="onInk" allowFontScaling={false}>
        {initialsOf(name)}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  letters: { alignItems: "center", justifyContent: "center" },
});
