/** The conversations that were put away: to be read again, or to go back into the list. And when that happens by itself. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Choice } from "@/shared/ui/Choice";
import { Icon } from "@/shared/ui/Icon";
import { Row } from "@/shared/ui/Row";
import { toast } from "@/shared/ui/toast";
import type { Archived } from "@/shared/workspace";

import { archiveList, AUTO_ARCHIVE, autoArchive, changeAutoArchive, giveBack } from "../archive";
import { useHeld } from "../held";
import { Months } from "./Months";
import { Group, NotHere, Note, useDay, useSaid } from "./parts";
import { SearchField } from "./SearchField";

export function Archive({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const day = useDay();
  const said = useSaid();
  const { query, state, months } = archiveList.useNow();
  const takeOut = async (id: string) => {
    if (said(await giveBack(id))) toast(t("manage.unarchived"), true);
  };

  const draw = ({ id, title, at }: Archived) => {
    const name = title || t("chats.untitled");
    return (
      <View key={id} style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={name}
          onPress={() => onOpen(id)}
          style={({ pressed }) => [styles.words, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Row label={name} line={at ? day(at) : undefined} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("manage.unarchive")}: ${name}`}
          onPress={() => void takeOut(id)}
          style={({ pressed }) => [styles.back, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Icon name="unarchive" size={20} color={colors.ink} />
        </Pressable>
      </View>
    );
  };
  const none = months?.total === 0;
  return (
    <>
      {months && !(none && !query) ? (
        <SearchField
          label={t("settings.archiveSearch")}
          before={query}
          onSearch={archiveList.search}
        />
      ) : null}
      {query ? null : <ByItself />}
      {months ? null : <NotHere state={state} onRetry={archiveList.again} />}
      {none ? <Note>{t(query ? "settings.months.none" : "settings.archiveEmpty")}</Note> : null}
      {months ? <Months list={archiveList} months={months.months} draw={draw} /> : null}
    </>
  );
}

/** After how long without a new message a conversation is put away. Every device of the person has the same. */
function ByItself() {
  const { t } = useTranslation();
  const said = useSaid();
  const { value } = useHeld(autoArchive);
  if (value === undefined) return null;
  return (
    <>
      <Group>
        <Choice
          icon="archive"
          label={t("settings.autoArchive.title")}
          value={String(value)}
          options={AUTO_ARCHIVE.map((count) => ({
            id: String(count),
            label: t(count ? "settings.autoArchive.after" : "settings.autoArchive.never", {
              count,
            }),
            short: count ? t("settings.autoArchive.months", { count }) : undefined,
          }))}
          onChange={async (id) => {
            const next = AUTO_ARCHIVE.find((count) => String(count) === id);
            if (next !== undefined) said(await changeAutoArchive(next));
          }}
        />
      </Group>
      <Note>{t("settings.autoArchive.note")}</Note>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  words: { flex: 1 },
  back: {
    width: TOUCH,
    height: TOUCH,
    marginRight: -12,
    alignItems: "center",
    justifyContent: "center",
  },
});
