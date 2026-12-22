/** Who the next conversation is with, in text and in voice. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

export function AgentsSheet() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const open = usePanels((panels) => panels.sheet === "agents");
  const close = usePanels((panels) => panels.closeSheet);
  const agents = useWorkspace((work) => work.agents);
  const chosen = useWorkspace((work) => work.agent);
  const choose = useWorkspace((work) => work.choose);
  return (
    <Sheet open={open} title={t("agents.title")} onClose={close}>
      {agents.map(({ id, name, purpose }) => (
        <Pressable
          key={id}
          accessibilityRole="radio"
          accessibilityState={{ checked: name === chosen }}
          accessibilityLabel={`${name}, ${purpose}`}
          onPress={() => {
            choose(name);
            close();
          }}
          style={({ pressed }) => [
            styles.agent,
            { backgroundColor: name === chosen || pressed ? colors.soft : undefined },
          ]}
        >
          <View style={styles.words}>
            <Txt variant="label">{name}</Txt>
            <Txt variant="small" color="muted">
              {purpose}
            </Txt>
          </View>
          {name === chosen ? <Icon name="check" color={colors.ink} /> : null}
        </Pressable>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  agent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: radius.inner,
  },
  words: { flex: 1 },
});
