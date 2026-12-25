/** The ways into the account, and the way out of it on every device. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { Icon } from "@/shared/ui/Icon";
import { PROVIDER_NAMES, ProviderMark, type Provider } from "@/shared/ui/ProviderMark";
import { Row } from "@/shared/ui/Row";
import { colors as palette } from "@/shared/theme/tokens";

import { removeMethod, signInMethods } from "../account";
import { useHeld } from "../held";
import { Devices } from "./Devices";
import { Ask, Group, InBrowser, NotHere, Note, useDay, useSaid } from "./parts";
import { Connect } from "./Providers";
import { Plate } from "./ProviderPlate";

const isKnown = (brand: string | null): brand is Provider =>
  brand !== null && brand in PROVIDER_NAMES;

const Mark = ({ brand }: { brand: string | null }) => (
  <Plate>
    {isKnown(brand) ? (
      <ProviderMark provider={brand} />
    ) : (
      <Icon name="key" size={16} color={palette.light.ink} />
    )}
  </Plate>
);

/** `onLeft`: this phone was signed out too. */
export function Security({ onLeft }: { onLeft: () => void }) {
  const { t } = useTranslation();
  const day = useDay();
  const said = useSaid();
  const { value, state } = useHeld(signInMethods);
  /** Which one is being connected, or taken away. */
  const [linking, setLinking] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  return (
    <>
      {value ? (
        <>
          <Group title={t("settings.security.methods")}>
            {value.methods.map(({ id, provider, label, brand, primary, createdAt }) => (
              <View key={id ?? provider} style={styles.row}>
                <View style={styles.words}>
                  <Row
                    icon={<Mark brand={brand} />}
                    label={label}
                    line={
                      primary
                        ? t("settings.security.primary")
                        : createdAt
                          ? t("settings.security.linked", { date: day(createdAt) })
                          : t("settings.security.linkedPlain")
                    }
                  />
                </View>
                {id && !primary ? (
                  <Connect
                    label={t("settings.security.remove")}
                    onPress={() => setRemoving({ id, name: label })}
                  />
                ) : null}
              </View>
            ))}
            {value.linkable.map(({ id, label, brand }) => (
              <View key={id} style={styles.row}>
                <View style={styles.words}>
                  <Row
                    icon={<Mark brand={brand} />}
                    label={label}
                    line={t("settings.security.notLinked")}
                  />
                </View>
                <Connect onPress={() => setLinking(label)} />
              </View>
            ))}
          </Group>
          {value.linkable.length ? <Note>{t("settings.security.note")}</Note> : null}
        </>
      ) : (
        <NotHere state={state} onRetry={() => void signInMethods.bring()} />
      )}
      <Devices onLeft={onLeft} />
      <InBrowser
        open={linking !== null}
        title={t("settings.security.connectTitle", { name: linking })}
        body={t("settings.security.connectBody")}
        onClose={() => setLinking(null)}
      />
      <Ask
        open={removing !== null}
        title={t("settings.security.removeTitle", { name: removing?.name })}
        body={t("settings.security.removeBody", { name: removing?.name })}
        yes={t("settings.security.removeYes")}
        no={t("settings.security.removeNo")}
        onYes={() => {
          if (removing) void removeMethod(removing.id).then(said);
          setRemoving(null);
        }}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  words: { flex: 1 },
});
