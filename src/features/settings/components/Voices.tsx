/** How the agents sound. Each voice can be heard before it is chosen. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { REALTIME_VOICES } from "@/core";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";
import { useReading } from "@/shared/voice";

import { useHeld } from "../held";
import { changePreferences, preferences } from "../preferences";
import { Group, NotHere, Note, useSaid } from "./parts";

const SIZE = 36;

export function Voices() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const said = useSaid();
  const { value, state } = useHeld(preferences);
  const heard = useReading(({ id }) => id);
  if (!value) return <NotHere state={state} onRetry={() => void preferences.bring()} />;

  const hear = (id: string) => {
    const { start, stop } = useReading.getState();
    if (heard === `voice ${id}`) return stop();
    start(
      `voice ${id}`,
      t("settings.voice.sample"),
      (problem) =>
        toast(
          t(
            problem === "offline" || problem === "provider"
              ? `voice.problem.${problem}`
              : "settings.voice.unheard",
          ),
        ),
      id,
    );
  };
  return (
    <>
      <Note>{t("settings.voice.note")}</Note>
      <Group>
        {REALTIME_VOICES.map(({ id, label, description }) => {
          const chosen = id === value.voiceModeVoice;
          const playing = heard === `voice ${id}`;
          return (
            <View key={id} style={styles.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(playing ? "settings.voice.quiet" : "settings.voice.hear", {
                  name: label,
                })}
                hitSlop={6}
                onPress={() => hear(id)}
                style={({ pressed }) => [
                  styles.play,
                  { backgroundColor: colors.line, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Icon name={playing ? "stop" : "play"} size={14} color={colors.ink} />
              </Pressable>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen }}
                accessibilityLabel={label}
                accessibilityHint={description}
                onPress={() => {
                  if (!chosen) void changePreferences({ voiceModeVoice: id }).then(said);
                }}
                style={({ pressed }) => [styles.voice, { opacity: pressed ? 0.6 : 1 }]}
              >
                <View style={styles.words}>
                  <Txt>{label}</Txt>
                  <Txt variant="small" color="muted">
                    {description}
                  </Txt>
                </View>
                {chosen ? <Icon name="check" size={20} color={colors.ink} /> : null}
              </Pressable>
            </View>
          );
        })}
      </Group>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  play: {
    width: SIZE,
    height: SIZE,
    marginLeft: -4,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: SIZE / 2,
  },
  voice: {
    flex: 1,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  words: { flex: 1 },
});
