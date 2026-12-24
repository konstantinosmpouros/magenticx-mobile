/** What the person tells every agent about themselves. Saved all together, when they say so. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { CUSTOM_INSTRUCTIONS_LIMITS as LIMITS, type CustomInstructions } from "@/core";
import { Button } from "@/shared/ui/Button";
import { toast } from "@/shared/ui/toast";
import { Toggle } from "@/shared/ui/Toggle";

import { useHeld } from "../held";
import { changePreferences, preferences } from "../preferences";
import { Field } from "./Field";
import { Group, NotHere, useSaid } from "./parts";

const ASKED = ["nickname", "occupation", "traits", "about"] as const;

export function Instructions({ onDone }: { onDone: () => void }) {
  const { value, state } = useHeld(preferences);
  if (!value) return <NotHere state={state} onRetry={() => void preferences.bring()} />;
  return <Form before={value.customInstructions} onDone={onDone} />;
}

function Form({ before, onDone }: { before: CustomInstructions; onDone: () => void }) {
  const { t } = useTranslation();
  const said = useSaid();
  const [now, setNow] = useState(before);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const done = said(await changePreferences({ customInstructions: now }));
    setSaving(false);
    // It stays as it was written, to be saved again.
    if (!done) return;
    toast(t("settings.personal.saved"), true);
    onDone();
  };
  return (
    <>
      <Group>
        <Toggle
          icon="zap"
          label={t("settings.personal.apply")}
          on={now.enabled}
          onChange={(enabled) => setNow({ ...now, enabled })}
        />
      </Group>
      {ASKED.map((name) => (
        <Field
          key={name}
          label={t(`settings.personal.${name}`)}
          hint={t(`settings.personal.${name}Hint`)}
          value={before[name]}
          longest={LIMITS[name]}
          long={name === "traits" || name === "about"}
          onChange={(text) => setNow((words) => ({ ...words, [name]: text }))}
        />
      ))}
      <View style={styles.save}>
        <Button label={t("manage.save")} disabled={saving} onPress={() => void save()} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({ save: { flexDirection: "row", paddingTop: 18 } });
