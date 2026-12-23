/** What the plus opens: where the file comes from. The phone's own pickers do the rest. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet } from "react-native";

import { useDraftFiles } from "@/shared/attachments";
import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";

import { pickFrom, type FileSource } from "../pick";

const SOURCES: { source: FileSource; icon: IconName }[] = [
  { source: "photos", icon: "image" },
  { source: "camera", icon: "camera" },
  { source: "files", icon: "clip" },
];
/** An iPhone cannot open a picker over a sheet that is still leaving, so it leaves first. */
const SHEET_GONE_MS = 480;

export function AttachSheet() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const open = usePanels((panels) => panels.sheet === "attach");
  const close = usePanels((panels) => panels.closeSheet);
  const add = useDraftFiles((draft) => draft.add);
  const say = useDraftFiles((draft) => draft.say);

  const choose = async (source: FileSource) => {
    close();
    await new Promise((done) => setTimeout(done, SHEET_GONE_MS));
    const picked = await pickFrom[source]();
    if (picked === "refused") say("camera");
    else if (picked.length > 0) add(picked);
  };

  return (
    <Sheet open={open} title={t("attach.title")} onClose={close}>
      {SOURCES.map(({ source, icon }) => (
        <Pressable
          key={source}
          accessibilityRole="button"
          onPress={() => void choose(source)}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: pressed ? colors.soft : undefined },
          ]}
        >
          <Icon name={icon} color={colors.ink} />
          <Txt variant="label">{t(`attach.${source}`)}</Txt>
        </Pressable>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 15,
    paddingHorizontal: 12,
    borderRadius: radius.inner,
  },
});
