/**
 * What the plus opens: where a file comes from, what the message is for, and how freely the
 * agent works. The phone's own pickers do the rest.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { APPROVAL_MODES, filterCommands, type ApprovalMode, type SlashCommand } from "@/core";
import { useDraftFiles } from "@/shared/attachments";
import { aboutOf, lookOf, refusalOf, RESEARCHES, SIDE, useAim } from "@/shared/commands";
import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";
import { useEffort, useWorkspace } from "@/shared/workspace";

import { pickFrom, type FileSource } from "../pick";
import { Connectors } from "./Connectors";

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

/** What opens over its first page. */
type Page = "commands" | "connectors" | "effort" | "freedom";

export function AttachSheet() {
  const { t } = useTranslation();
  const open = usePanels((panels) => panels.sheet === "attach");
  const close = usePanels((panels) => panels.closeSheet);
  const [page, setPage] = useState<Page | null>(null);
  // It opens at its beginning, whatever it was left at.
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setPage(null);
  }
  return (
    <Sheet
      open={open}
      page={page ?? ""}
      title={t(page ? `${page}.title` : "attach.title")}
      onClose={close}
      onBack={page ? () => setPage(null) : undefined}
    >
      {/* Made only while the panel is there: it follows the conversation in front. */}
      {page === "connectors" ? (
        <Connectors />
      ) : (
        <AttachPages page={page} onPage={setPage} onDone={close} />
      )}
    </Sheet>
  );
}

type AttachPagesProps = {
  page: Exclude<Page, "connectors"> | null;
  onPage: (page: Page | null) => void;
  onDone: () => void;
};

function AttachPages({ page, onPage, onDone }: AttachPagesProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const add = useDraftFiles((draft) => draft.add);
  const say = useDraftFiles((draft) => draft.say);
  /** Of the conversation in front, or of the next one. */
  const front = useWorkspace((work) => work.front) ?? undefined;
  const mode = useWorkspace(
    (work) => (work.front && work.conversations[work.front]?.mode) || work.mode,
  );
  const allow = useWorkspace((work) => work.allow);
  const { aim, commands, toggle } = useAim(front);
  const {
    levels,
    level,
    choose: think,
  } = useEffort(
    useWorkspace((work) => (work.front && work.conversations[work.front]?.agent.id) || work.agent),
  );

  const choose = async (source: FileSource) => {
    onDone();
    await new Promise((done) => setTimeout(done, SHEET_GONE_MS));
    const picked = await pickFrom[source]();
    if (picked === "refused") say("camera");
    else if (picked.length > 0) add(picked);
  };
  const take = (command: SlashCommand) => {
    toggle(command);
    onDone();
  };

  /** The ones with a place of their own, each with its line under it. */
  const first = [SIDE, ...RESEARCHES].flatMap(
    (name) => commands.find((item) => item.name === name) ?? [],
  );
  const others = filterCommands(
    commands.filter((command) => !first.includes(command)),
    "",
  );
  if (page === "commands")
    return others.map((command) => (
      <Line
        key={command.name}
        {...lookOf(command.name, t)}
        line={command.available ? aboutOf(command, t) : refusalOf(command, t)}
        off={!command.available}
        on={aim?.command === command.name}
        onPress={() => take(command)}
      />
    ));
  // One is chosen, and the first page says which.
  if (page === "effort")
    return levels.map((id) => (
      <Line
        key={id}
        label={t(`effort.${id}`)}
        line={t(`effort.${id}_line`)}
        on={id === level}
        onPress={() => {
          think(id);
          onPage(null);
        }}
      />
    ));
  if (page === "freedom")
    return APPROVAL_MODES.map((id) => (
      <Line
        key={id}
        icon={MODE_ICONS[id]}
        label={t(`freedom.${id}`)}
        line={t(`freedom.${id}_line`)}
        on={id === mode}
        onPress={() => {
          onPage(null);
          void allow(id, front).then((done) => done || toast(t("manage.problem.failed")));
        }}
      />
    ));
  return (
    <>
      {SOURCES.map(({ source, icon }) => (
        <Line
          key={source}
          icon={icon}
          label={t(`attach.${source}`)}
          onPress={() => void choose(source)}
        />
      ))}
      {commands.length > 0 ? (
        <>
          <View style={[styles.line, { backgroundColor: colors.line }]} />
          {first.map((command) => (
            <Line
              key={command.name}
              {...lookOf(command.name, t)}
              line={
                command.available
                  ? command.name === SIDE
                    ? t("commands.sideLine")
                    : undefined
                  : refusalOf(command, t)
              }
              off={!command.available}
              on={aim?.command === command.name}
              onPress={() => take(command)}
            />
          ))}
          {others.length > 0 ? (
            <Line
              icon="slash"
              label={t("commands.title")}
              further
              onPress={() => onPage("commands")}
            />
          ) : null}
        </>
      ) : null}
      <View style={[styles.line, { backgroundColor: colors.line }]} />
      <Line
        icon="plug"
        label={t("connectors.title")}
        further
        onPress={() => onPage("connectors")}
      />
      {level ? (
        <Line
          icon="memory"
          label={t("effort.title")}
          now={t(`effort.${level}`)}
          further
          onPress={() => onPage("effort")}
        />
      ) : null}
      <Line
        icon={MODE_ICONS[mode]}
        label={t("freedom.title")}
        now={t(`freedom.${mode}`)}
        further
        onPress={() => onPage("freedom")}
      />
    </>
  );
}

type LineProps = {
  icon?: IconName;
  label: string;
  line?: string;
  /** It cannot be chosen now. Its line says why. */
  off?: boolean;
  /** It is the one chosen, or not. Left out where a touch only does something. */
  on?: boolean;
  /** How it stands now, before the arrow. */
  now?: string;
  /** It opens a page. */
  further?: boolean;
  onPress: () => void;
};

function Line({ icon, label, line, off = false, on, now, further = false, onPress }: LineProps) {
  const { colors } = useTheme();
  const ink = off ? "muted" : "ink";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, selected: on }}
      accessibilityValue={now ? { text: now } : undefined}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.soft : undefined }]}
    >
      {icon ? <Icon name={icon} color={colors[ink]} /> : null}
      <View style={styles.words}>
        <Txt variant="label" color={ink}>
          {label}
        </Txt>
        {line ? (
          <Txt variant="small" color="muted">
            {line}
          </Txt>
        ) : null}
      </View>
      {now ? (
        <Txt color="muted" numberOfLines={1} style={styles.now}>
          {now}
        </Txt>
      ) : null}
      {on ? <Icon name="check" size={18} color={colors.ink} /> : null}
      {further ? <Icon name="next" size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { height: StyleSheet.hairlineWidth, marginVertical: 8, marginHorizontal: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: radius.inner,
  },
  words: { flex: 1 },
  now: { flexShrink: 1, maxWidth: "60%", textAlign: "right" },
});
