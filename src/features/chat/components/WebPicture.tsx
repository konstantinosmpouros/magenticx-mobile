/**
 * A picture of another site, inside the answer. It comes through the platform: the site
 * never learns who is reading. When there is none, a card that leads to it.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, Pressable, StyleSheet, View } from "react-native";

import { citationHostname, REMOTE_IMAGES_BASE_PATH } from "@/core";
import { useSmallPicture } from "@/shared/files";
import { useSession } from "@/shared/session";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { openLink, type PictureProps } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";
import { viewPicture } from "@/shared/ui/viewer";

import { Breathing } from "./Breathing";
import { ResultCard } from "./ResultCard";

/** The tallest and the narrowest it is shown: the rest is a tap away. */
const TALLEST = 4 / 5;
const WIDEST = 3;

function WebPicture({ url, about }: PictureProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const userId = useSession((session) => session.user?.id);
  const [shape, setShape] = useState(16 / 9);
  const picture = useSmallPicture(
    userId
      ? `${REMOTE_IMAGES_BASE_PATH}/${encodeURIComponent(userId)}?url=${encodeURIComponent(url)}`
      : null,
  );
  const site = citationHostname(url);
  const title = about || t("markdown.picture");
  if (picture === null)
    return <ResultCard icon="image" title={title} line={site} onPress={() => openLink(url)} />;
  const ground = [styles.picture, { backgroundColor: colors.soft, aspectRatio: shape }];
  return (
    <View style={styles.whole}>
      {picture === undefined ? (
        <Breathing style={ground} />
      ) : (
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={title}
          onPress={() =>
            viewPicture([{ id: url, uri: picture, name: title, mime: "image/*", image: true }], url)
          }
          style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
        >
          <Image
            source={{ uri: picture }}
            resizeMode="contain"
            onLoad={({ nativeEvent: { source } }) => {
              if (source?.width && source.height)
                setShape(Math.min(WIDEST, Math.max(TALLEST, source.width / source.height)));
            }}
            style={ground}
          />
        </Pressable>
      )}
      <Txt
        variant="small"
        color="muted"
        accessibilityRole="link"
        numberOfLines={2}
        onPress={() => openLink(url)}
      >
        {about ? `${about}, ${site}` : site}
      </Txt>
    </View>
  );
}

/** For the text it stands in. */
export const webPicture = (picture: PictureProps) => <WebPicture {...picture} />;

const styles = StyleSheet.create({
  whole: { gap: spacing.xs + 2 },
  picture: { width: "100%", borderRadius: radius.inner },
});
