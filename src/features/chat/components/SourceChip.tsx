/** Where a sentence comes from, inside the text: the site's own small picture and its name. */
import { use } from "react";
import { Pressable, StyleSheet } from "react-native";

import { fonts, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { useChipGround, type SourceProps } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";

import { Sources } from "../hooks/useSources";
import { usePlace } from "../look";
import { SiteMark } from "@/shared/ui/SiteMark";

const HEIGHT = 22;

function SourceChip({ ids, name }: SourceProps) {
  const { colors } = useTheme();
  const { look } = usePlace();
  const ground = useChipGround();
  const url = use(Sources).get(ids[0])?.url;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={name}
      hitSlop={11}
      onPress={() => look({ kind: "sources", ids })}
      style={[styles.chip, { backgroundColor: colors[ground] }]}
    >
      {url ? <SiteMark url={url} size={14} /> : null}
      <Txt variant="small" color="muted" numberOfLines={1} style={styles.name}>
        {name}
      </Txt>
    </Pressable>
  );
}

/** For the text it stands in. */
export const sourceChip = (source: SourceProps) => <SourceChip {...source} />;

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    height: HEIGHT,
    maxWidth: 220,
    borderRadius: HEIGHT / 2,
    paddingLeft: spacing.xs,
    paddingRight: spacing.sm,
    // Text sets it on the line of its letters. This brings it to their middle.
    transform: [{ translateY: 5 }],
  },
  name: { flexShrink: 1, fontFamily: fonts.medium },
});
