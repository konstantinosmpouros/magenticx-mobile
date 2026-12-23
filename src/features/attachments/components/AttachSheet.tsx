/** What the plus opens: where a file comes from, and how freely the agent works. The phone's own pickers do the rest. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { APPROVAL_MODES, type ApprovalMode } from "@/core";
import { useDraftFiles } from "@/shared/attachments";
import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Choice } from "@/shared/ui/Choice";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

import { pickFrom, type FileSource } from "../pick";

const SOURCES: { source: FileSource; icon: IconName }[] = [
  { source: "photos", icon: "image" },
  { source: "camera", icon: "camera" },
  { source: "files", icon: "clip" },
];
/** As the platform marks them. */
const MODE_ICONS: Record<ApprovalMode, IconName> = {
  always_ask: "hand",
  ask_changes: "penLine",
  ask_selected: "checks",
  autopilot: "zap",
};
/** An iPhone cannot open a picker over a sheet that is still leaving, so it leaves first. */
const SHEET_GONE_MS = 480;

export function AttachSheet() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const open = usePanels((panels) => panels.sheet === "attach");
  const close = usePanels((panels) => panels.closeSheet);
  const add = useDraftFiles((draft) => draft.add);
  const say = useDraftFiles((draft) => draft.say);
  /** Of the conversation in front, or of the next one. */
  const front = useWorkspace((work) => work.front) ?? undefined;
  const mode = useWorkspace(
    (work) => (work.front && work.conversations[work.front]?.mode) || work.mode,
  );
  const allow = useWorkspace((work) => work.allow);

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
      <View style={[styles.mode, { borderTopColor: colors.line }]}>
        <Choice
          icon={MODE_ICONS[mode]}
          label={t("freedom.title")}
          value={mode}
          options={APPROVAL_MODES.map((id) => ({
            id,
            label: t(`freedom.${id}`),
            line: t(`freedom.${id}_line`),
          }))}
          onChange={(next) =>
            void allow(next, front).then((done) => done || toast(t("manage.problem.failed")))
          }
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  mode: {
    marginTop: 8,
    paddingTop: 8,
    marginHorizontal: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 15,
    paddingHorizontal: 12,
    borderRadius: radius.inner,
  },
});
