/** Text in which the words being looked for stand out. Around it, `Finding` says what they are. */
import { createContext, use } from "react";
import { Text } from "react-native";

import { cutAt } from "@/shared/find";
import type { ColorToken } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

export const Finding = createContext("");

/** `on`: the colour of the text around it, which the found words turn over. */
export function Found({ children, on = "ink" }: { children: string; on?: ColorToken }) {
  const { colors } = useTheme();
  const query = use(Finding);
  if (!query.trim()) return children;
  const turned = on === "ink" ? colors.background : colors.ink;
  return cutAt(children, query).map(({ text, found }, index) =>
    found ? (
      <Text key={index} style={{ backgroundColor: colors[on], color: turned }}>
        {text}
      </Text>
    ) : (
      text
    ),
  );
}
