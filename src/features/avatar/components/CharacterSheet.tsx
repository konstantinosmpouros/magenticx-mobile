/** Who it is, and what it wears. */
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from "react-native";

import { usePreferences, type AvatarLook } from "@/shared/preferences";
import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Sheet } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";

import { characterOf, CHARACTERS, PLAIN } from "../characters";

const HATS = {
  none: null,
  cap: require("@/assets/images/avatars/hat-cap.webp"),
  beanie: require("@/assets/images/avatars/hat-beanie.webp"),
  top: require("@/assets/images/avatars/hat-top.webp"),
} satisfies Record<AvatarLook["hat"], ImageSourcePropType | null>;
const GLASSES = {
  none: null,
  round: require("@/assets/images/avatars/glasses-round.webp"),
  sun: require("@/assets/images/avatars/glasses-sun.webp"),
} satisfies Record<AvatarLook["glasses"], ImageSourcePropType | null>;

type SheetProps = { open: boolean; onClose: () => void; onHeight: (height: number) => void };

export function CharacterSheet({ open, onClose, onHeight }: SheetProps) {
  const { t } = useTranslation();
  const { avatar, avatarLooks, change } = usePreferences();
  const character = characterOf(avatar);
  const look = avatarLooks[character.id] ?? PLAIN;
  // Dark things need light behind them, in the dark theme too.
  const ground = character.ground.light[1];
  const wear = (part: Partial<AvatarLook>) =>
    change({ avatarLooks: { ...avatarLooks, [character.id]: { ...look, ...part } } });
  return (
    <Sheet clear open={open} title={t("avatar.title")} onClose={onClose} onHeight={onHeight}>
      <View style={styles.row}>
        {CHARACTERS.map(({ id, name, picture }) => (
          <Choice
            key={id}
            label={name}
            chosen={id === character.id}
            onPress={() => change({ avatar: id })}
          >
            <Image source={picture} style={styles.face} />
            <Txt variant="small">{name}</Txt>
          </Choice>
        ))}
      </View>
      <Title text={t("avatar.color")} />
      <View style={styles.row}>
        {character.colors.map((color, index) => (
          <Choice
            key={color}
            label={t("avatar.colorNumber", { number: index + 1 })}
            chosen={look.color === index}
            onPress={() => wear({ color: index })}
          >
            <View style={[styles.swatch, { backgroundColor: color }]} />
          </Choice>
        ))}
      </View>
      {character.hats ? (
        <>
          <Title text={t("avatar.hat")} />
          <View style={styles.row}>
            {(Object.keys(HATS) as AvatarLook["hat"][]).map((hat) => (
              <Choice
                key={hat}
                label={t(`avatar.hats.${hat}`)}
                chosen={look.hat === hat}
                onPress={() => wear({ hat })}
              >
                <Thing picture={HATS[hat]} ground={ground} />
              </Choice>
            ))}
          </View>
        </>
      ) : null}
      <Title text={t("avatar.glasses")} />
      <View style={styles.row}>
        {(Object.keys(GLASSES) as AvatarLook["glasses"][]).map((glasses) => (
          <Choice
            key={glasses}
            label={t(`avatar.glassesKinds.${glasses}`)}
            chosen={look.glasses === glasses}
            onPress={() => wear({ glasses })}
          >
            <Thing picture={GLASSES[glasses]} ground={ground} />
          </Choice>
        ))}
      </View>
    </Sheet>
  );
}

const Title = ({ text }: { text: string }) => (
  <Txt variant="small" color="muted" style={styles.title}>
    {text}
  </Txt>
);

type ThingProps = { picture: ImageSourcePropType | null; ground: string };

function Thing({ picture, ground }: ThingProps) {
  const { t } = useTranslation();
  return picture ? (
    <View style={[styles.thing, { backgroundColor: ground }]}>
      <Image source={picture} style={styles.picture} />
    </View>
  ) : (
    <Txt variant="small">{t("avatar.without")}</Txt>
  );
}

type ChoiceProps = { label: string; chosen: boolean; onPress: () => void; children: ReactNode };

function Choice({ label, chosen, onPress, children }: ChoiceProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: chosen }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.choice,
        { backgroundColor: colors.soft, borderColor: chosen ? colors.ink : colors.soft },
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  title: { paddingHorizontal: 8, paddingTop: 16, paddingBottom: 8 },
  choice: {
    flex: 1,
    minHeight: 64,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderWidth: 2,
    borderRadius: radius.inner,
  },
  face: { width: 56, height: 56, borderRadius: 28 },
  swatch: { width: 34, height: 34, borderRadius: 17 },
  thing: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  picture: { width: 40, height: 40 },
});
