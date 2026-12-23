/** The files that go with the message, in a row above the field, and why one was left out. */
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { MAX_FILES, MAX_MEGABYTES, useDraftFiles } from "@/shared/attachments";
import { FileTile, TILE } from "@/shared/ui/FileTile";
import { Txt } from "@/shared/ui/Txt";
import { viewPicture } from "@/shared/ui/viewer";
import { useDictation } from "@/shared/voice";

const GAP = 12;
const NOTICE = 44;

/** The room they take above the dock now. */
export function useFilesHeight(): number {
  const { files } = useDraftFiles();
  const notice = useNotice();
  return (files.length > 0 ? TILE + GAP : 0) + (notice ? NOTICE : 0);
}

/** One line at a time: why a file was left out, or why nothing was dictated. */
function useNotice(): string | null {
  const { t } = useTranslation();
  const left = useDraftFiles((draft) => draft.notice);
  const unsaid = useDictation((dictation) => dictation.problem);
  if (left) return t(`attach.${left}Notice`, { files: MAX_FILES, size: MAX_MEGABYTES });
  return unsaid ? t(`voice.problem.${unsaid}`) : null;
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
  const { files, remove } = useDraftFiles();
  const notice = useNotice();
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
        <Txt
          variant="small"
          color="muted"
          accessibilityLiveRegion="polite"
          numberOfLines={2}
          style={styles.notice}
        >
          {notice}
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
            <FileTile
              key={file.id}
              file={file}
              onRemove={() => remove(file.id)}
              onPress={file.image ? () => viewPicture(files, file.id) : undefined}
            />
          ))}
        </ScrollView>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: "absolute" },
  notice: { height: NOTICE, paddingHorizontal: 10, paddingBottom: 8, textAlignVertical: "bottom" },
  // Room at the top for the crosses, which sit over the tiles' corners.
  strip: { marginTop: -8, overflow: "visible" },
  row: { gap: 12, paddingTop: 8, paddingHorizontal: 4, paddingRight: 12 },
});
