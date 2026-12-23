/** A chosen file: a picture as itself, anything else by its name. */
import { useTranslation } from "react-i18next";
import { Image, Pressable, StyleSheet, View } from "react-native";

import type { PickedFile } from "@/shared/attachments";
import { useTheme } from "@/shared/theme/useTheme";

import { Icon } from "./Icon";
import { Txt } from "./Txt";

export const TILE = 60;

type FileTileProps = {
  file: PickedFile;
  size?: number;
  onRemove?: () => void;
  /** Look at it, or open it. */
  onPress?: () => void;
};

export function FileTile({ file, size = TILE, onRemove, onPress }: FileTileProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View>
      <Pressable
        accessible={Boolean(onPress)}
        accessibilityRole={onPress ? (file.image ? "imagebutton" : "button") : undefined}
        accessibilityLabel={file.name}
        disabled={!onPress}
        onPress={onPress}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        {file.image ? (
          <Image
            source={{ uri: file.uri }}
            accessibilityLabel={file.name}
            style={[styles.picture, { width: size, height: size, backgroundColor: colors.soft }]}
          />
        ) : (
          <View style={[styles.file, { backgroundColor: colors.soft }]}>
            <Icon name="file" color={colors.ink} />
            <Txt variant="small" numberOfLines={1} style={styles.name}>
              {file.name}
            </Txt>
          </View>
        )}
      </Pressable>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("attach.remove", { name: file.name })}
          onPress={onRemove}
          hitSlop={11}
          style={[styles.remove, { backgroundColor: colors.ink, borderColor: colors.background }]}
        >
          <Icon name="close" size={14} color={colors.onInk} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { borderRadius: 18 },
  file: {
    height: TILE,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 14,
    paddingRight: 20,
    borderRadius: 18,
  },
  name: { maxWidth: 130 },
  remove: {
    position: "absolute",
    top: -7,
    right: -7,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
