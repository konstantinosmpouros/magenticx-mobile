/** A file of a message, chosen or sent: a picture as itself, anything else by its name. */
import { useTranslation } from "react-i18next";
import { Image, PixelRatio, Pressable, StyleSheet, View } from "react-native";

import type { PickedFile } from "@/shared/attachments";
import { smallPictureOf, useSmallPicture } from "@/shared/files";
import { useTheme } from "@/shared/theme/useTheme";

import { Icon } from "./Icon";
import { Txt } from "./Txt";

export const TILE = 60;
/** The platform measures the longer side and the tile is filled by the shorter one: this much covers a photo. */
const FULLER = 1.5;

type FileTileProps = {
  /** A picture without an address is one the platform keeps: a small copy of it is brought. */
  file: PickedFile;
  size?: number;
  /** It is on its way, to be looked at. */
  busy?: boolean;
  onRemove?: () => void;
  /** Look at it, or open it. */
  onPress?: () => void;
};

export function FileTile({ file, size = TILE, busy = false, onRemove, onPress }: FileTileProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const small = useSmallPicture(
    file.image && !file.uri
      ? smallPictureOf(file.id, PixelRatio.getPixelSizeForLayoutSize(size * FULLER))
      : null,
  );
  const picture = file.uri || small;
  const place = [styles.picture, { width: size, height: size, backgroundColor: colors.soft }];
  return (
    <View>
      <Pressable
        accessible={Boolean(onPress)}
        accessibilityRole={onPress ? (file.image ? "imagebutton" : "button") : undefined}
        accessibilityLabel={file.name}
        accessibilityState={{ busy }}
        disabled={!onPress || busy}
        onPress={onPress}
        style={({ pressed }) => ({ opacity: busy ? 0.5 : pressed ? 0.7 : 1 })}
      >
        {file.image && picture ? (
          <Image source={{ uri: picture }} accessibilityLabel={file.name} style={place} />
        ) : file.image && picture === undefined ? (
          <View style={place} />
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
