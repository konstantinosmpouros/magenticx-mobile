/** The files that go with the message, in a row above the field, and why one was left out. */
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { MAX_FILES, MAX_MEGABYTES, useDraftFiles } from "@/shared/attachments";
import { FileTile, TILE } from "@/shared/ui/FileTile";
import { Txt } from "@/shared/ui/Txt";

const GAP = 12;
const NOTICE = 26;

/** The room they take above the dock now. */
export function useFilesHeight(): number {
  const { files, notice } = useDraftFiles();
  return (files.length > 0 ? TILE + GAP : 0) + (notice ? NOTICE : 0);
}

export function DockFiles({
  bottom,
  left,
  width,
}: {
  bottom: number;
  left: number;
  width: number;
}) {
  const { t } = useTranslation();
  const { files, notice, remove } = useDraftFiles();
  const height = useFilesHeight();
  if (height === 0) return null;
  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(80)}
      pointerEvents="box-none"
      style={[styles.place, { left, width, top: bottom - height, height }]}
    >
      {notice ? (
        <Txt variant="small" color="muted" accessibilityLiveRegion="polite" style={styles.notice}>
          {t(`attach.${notice}Notice`, { files: MAX_FILES, size: MAX_MEGABYTES })}
        </Txt>
      ) : null}
      {files.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.strip}
          contentContainerStyle={styles.row}
        >
          {files.map((file) => (
            <FileTile key={file.id} file={file} onRemove={() => remove(file.id)} />
          ))}
        </ScrollView>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: "absolute" },
  notice: { height: NOTICE, paddingHorizontal: 10 },
  // Room at the top for the crosses, which sit over the tiles' corners.
  strip: { marginTop: -8, overflow: "visible" },
  row: { gap: 12, paddingTop: 8, paddingHorizontal: 4, paddingRight: 12 },
});
