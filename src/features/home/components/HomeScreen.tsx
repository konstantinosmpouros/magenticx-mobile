/** Home is a new conversation: the field is ready and says who it is written to, and the pet waits above it. */
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Keyboard, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAim } from "@/shared/commands";
import { askOf, needsAccount, STORIES } from "@/shared/demo";
import { useSession } from "@/shared/session";
import { useTheme } from "@/shared/theme/useTheme";
import { useArrival } from "@/shared/ui/arrival";
import { useDock } from "@/shared/ui/dock";
import { TopBar } from "@/shared/ui/modes";
import { useWorkspace } from "@/shared/workspace";

import { asksHeight, DemoAsks } from "./DemoAsks";
import { PrivateSwitch, PrivateWords } from "./PrivateSwitch";

const PLEASED_MS = 1800;
const SETTLED_MS = 1600;

export function HomeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const agent = useWorkspace((work) => work.agents.find(({ id }) => id === work.agent)?.name);
  const begin = useWorkspace((work) => work.begin);
  const guest = useSession((session) => session.guest);
  const { aim, direct } = useAim();
  const reach = useArrival((arrival) => arrival.reach);
  const [pleased, setPleased] = useState(false);

  // The way in ends here: from now on the parts of a screen are simply there.
  useEffect(() => {
    const timer = setTimeout(() => reach("here"), SETTLED_MS);
    return () => clearTimeout(timer);
  }, [reach]);
  useEffect(() => {
    if (!pleased) return;
    const timer = setTimeout(() => setPleased(false), PLEASED_MS);
    return () => clearTimeout(timer);
  }, [pleased]);

  useDock({
    shape: "field",
    mode: "text",
    composer: {
      placeholder: aim?.placeholder ?? (agent ? t("chat.writeTo", { agent }) : t("chat.message")),
      aim: aim ?? undefined,
      agent,
      onTalk: () => router.push("/voice"),
      onSend: (text, files) => {
        if (needsAccount()) return false;
        // While the field is still here: gone with this screen, it may not hear it in time.
        Keyboard.dismiss();
        const { text: words, ...manner } = direct(text);
        router.push(`/chat/${begin(words, files, manner)}`);
      },
    },
    above: guest
      ? {
          height: asksHeight(STORIES.length),
          content: (
            <DemoAsks
              asks={STORIES.map((story) => askOf(story, t))}
              onAsk={(ask) => router.push(`/chat/${begin(ask)}`)}
            />
          ),
        }
      : undefined,
    pet: { state: pleased ? "happy" : "idle", label: "Omni", onPress: () => setPleased(true) },
  });

  return (
    // There is nothing to scroll here, so a tap anywhere puts the keyboard away.
    <Pressable
      accessible={false}
      onPress={Keyboard.dismiss}
      style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}
    >
      <TopBar>
        <PrivateSwitch />
      </TopBar>
      <PrivateWords />
    </Pressable>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
