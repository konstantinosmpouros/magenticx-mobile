/** Who the person is here: their name and photo, and the end of the account. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/ui/Button";
import { Face } from "@/shared/ui/Face";
import { Icon } from "@/shared/ui/Icon";
import { Sheet } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";

import { changeName, changePhoto, LONGEST_NAME, profile, removePhoto } from "../account";
import { useHeld } from "../held";
import { Field } from "./Field";
import type { Go } from "./pages";
import { Fact, Group, InBrowser, Line, NotHere, Note, useDay, useSaid } from "./parts";

const BADGE = 32;

export function Account({ name, go }: { name: string; go: Go }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const day = useDay();
  const said = useSaid();
  const [photos, setPhotos] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { value, state } = useHeld(profile);
  const date = { year: "numeric" } as const;
  const time = { hour: "2-digit", minute: "2-digit" } as const;

  const choose = async () => {
    setPhotos(false);
    if ((await changePhoto()) === false) toast(t("settings.account.photoFailed"));
  };
  return (
    <>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("settings.account.photo")}
          onPress={() => (value?.avatarUpdatedAt ? setPhotos(true) : void choose())}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <Face name={name} size={76} />
          <View
            style={[styles.badge, { backgroundColor: colors.ink, borderColor: colors.background }]}
          >
            <Icon name="camera" size={15} color={colors.onInk} />
          </View>
        </Pressable>
      </View>
      {value ? (
        <Group title={t("settings.account.profile")}>
          <Line
            label={t("settings.account.name")}
            now={name}
            onPress={() => go({ name: "name" })}
          />
          {value.email ? <Fact label={t("settings.account.email")} value={value.email} /> : null}
          {value.createdAt ? (
            <Fact label={t("settings.account.since")} value={day(value.createdAt, date)} />
          ) : null}
          {value.lastLoginAt ? (
            <Fact label={t("settings.account.last")} value={day(value.lastLoginAt, time)} />
          ) : null}
        </Group>
      ) : (
        <NotHere state={state} onRetry={() => void profile.bring()} />
      )}
      <Group>
        <Line icon="trash" label={t("settings.account.delete")} onPress={() => setLeaving(true)} />
      </Group>
      <Note>{t("settings.account.deleteNote")}</Note>
      <Sheet
        open={photos}
        title={t("settings.account.photoTitle")}
        onClose={() => setPhotos(false)}
      >
        <Line
          here
          icon="image"
          label={t("settings.account.photoPick")}
          onPress={() => void choose()}
        />
        <Line
          here
          icon="trash"
          label={t("settings.account.photoRemove")}
          onPress={() => {
            setPhotos(false);
            void removePhoto().then(said);
          }}
        />
      </Sheet>
      <InBrowser
        open={leaving}
        title={t("settings.account.deleteTitle")}
        body={t("settings.account.deleteBody")}
        onClose={() => setLeaving(false)}
      />
    </>
  );
}

export function Name({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const said = useSaid();
  const { value, state } = useHeld(profile);
  const [name, setName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!value) return <NotHere state={state} onRetry={() => void profile.bring()} />;
  const before = value.preferredName ?? value.displayName ?? "";

  const save = async () => {
    if (name === null || name.trim() === before) return onDone();
    setSaving(true);
    const done = said(await changeName(name));
    setSaving(false);
    if (done) onDone();
  };
  return (
    <>
      <Field
        label={t("settings.account.name")}
        hint={value.displayName ?? undefined}
        value={before}
        longest={LONGEST_NAME}
        onChange={setName}
      />
      <Note>{t("settings.account.nameHint")}</Note>
      <View style={styles.save}>
        <Button label={t("manage.save")} disabled={saving} onPress={() => void save()} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: "center", paddingTop: spacing.sm },
  badge: {
    position: "absolute",
    right: -4,
    bottom: -4,
    width: BADGE,
    height: BADGE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: BADGE / 2,
    borderWidth: 3,
  },
  save: { flexDirection: "row", paddingTop: 18 },
});
