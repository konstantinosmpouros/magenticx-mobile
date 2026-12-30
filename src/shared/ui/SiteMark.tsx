/** A site's own small picture, or its first letter. */
import { Image, StyleSheet, View } from "react-native";

import { citationHostname, FAVICONS_BASE_PATH } from "@/core";
import { useSmallPicture } from "@/shared/files";
import { useSession } from "@/shared/session";
import { colors as palette } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";

type SiteMarkProps = {
  url: string;
  size?: number;
  /** All of it, on a tile of its own. In a circle a logo that reaches its corners loses them. */
  whole?: boolean;
};

export function SiteMark({ url, size = 24, whole = false }: SiteMarkProps) {
  const { colors } = useTheme();
  const userId = useSession((session) => session.user?.id);
  const site = citationHostname(url);
  const picture = useSmallPicture(
    userId && site
      ? `${FAVICONS_BASE_PATH}/${encodeURIComponent(userId)}?host=${encodeURIComponent(site)}&v=3`
      : null,
  );
  const round = { width: size, height: size, borderRadius: whole ? size / 4 : size / 2 };
  const inside = size * 0.8;
  if (picture && whole)
    return (
      <View style={[styles.letter, round, styles.picture]}>
        <Image
          source={{ uri: picture }}
          resizeMode="contain"
          style={{ width: inside, height: inside }}
        />
      </View>
    );
  return picture ? (
    // On white in both themes: most of them are drawn for it.
    <Image source={{ uri: picture }} style={[round, styles.picture]} />
  ) : (
    <View style={[styles.letter, round, { backgroundColor: colors.line }]}>
      <Txt variant="small" color="muted" style={{ fontSize: size * 0.6, lineHeight: size }}>
        {site.charAt(0).toUpperCase()}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { backgroundColor: palette.light.background },
  letter: { alignItems: "center", justifyContent: "center" },
});
