/** Pictures a tool brought. A tap shows one over the whole screen. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, Pressable, StyleSheet } from "react-native";

import type { ToolResultImage } from "@/core";
import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { viewPicture } from "@/shared/ui/viewer";

export const uriOf = ({ mime_type, preview_base64 }: ToolResultImage): string[] =>
  preview_base64 ? [`data:${mime_type};base64,${preview_base64}`] : [];

export function Pictures({ uris, name }: { uris: string[]; name?: string }) {
  const { t } = useTranslation();
  const files = uris.map((uri, index) => ({
    ...{ id: String(index), uri, image: true },
    name: name ?? t("markdown.picture"),
    mime: /^data:([^;]+)/.exec(uri)?.[1] ?? "image/*",
  }));
  return files.map((file) => (
    <Shown
      key={file.id}
      uri={file.uri}
      name={file.name}
      onPress={() => viewPicture(files, file.id)}
    />
  ));
}

function Shown({ uri, name, onPress }: { uri: string; name: string; onPress: () => void }) {
  const { colors } = useTheme();
  const [shape, setShape] = useState(4 / 3);
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={name}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      <Image
        source={{ uri }}
        resizeMode="contain"
        onLoad={({ nativeEvent: { source } }) => {
          if (source?.width && source.height)
            setShape(Math.min(3, Math.max(0.8, source.width / source.height)));
        }}
        style={[styles.picture, { aspectRatio: shape, backgroundColor: colors.soft }]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({ picture: { width: "100%", borderRadius: radius.inner } });
