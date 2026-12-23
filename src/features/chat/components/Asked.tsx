/** What an agent was asked to do by the one it works for: often long, so a tap shows all of it. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";

import { Txt } from "@/shared/ui/Txt";

import { Part } from "./looks/Part";

const LINES = 4;

export function Asked({ text, again = false }: { text: string; again?: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Part title={t(again ? "helper.askedAgain" : "helper.asked")}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
      >
        <Txt variant="small" color="muted" numberOfLines={open ? undefined : LINES}>
          {text}
        </Txt>
      </Pressable>
    </Part>
  );
}
