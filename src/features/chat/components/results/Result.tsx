/**
 * Any result at all, for the tools nobody made a view for. It asks what the result is
 * (`shape.ts`), never whose tool it came from: a list, a table, one thing, or words.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import {
  citationHostname,
  fileExtension,
  formatNumber,
  humaniseName,
  recordRow,
  type JsonRecord,
  type RecordList,
} from "@/core";
import { fonts, spacing, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { CodeBlock, Markdown, openLink } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";

import { usePlace } from "../../look";
import {
  isEmpty,
  isPlain,
  isRecord,
  shapeOfValue,
  soften,
  type Read,
  type Shape,
} from "../../shape";
import { Fold, isLong, Line, Lines, More, Quiet, Trouble } from "./bits";
import { Pictures } from "./Pictures";
import { isAddress, MACHINE, useBrief, useSay } from "./say";
import { Chips, DataTable, Value } from "./Values";

const FEW = 8;
/** Values longer than this do not stand two in a line. */
const HALF = 18;
/** Files that are not prose, however they begin. */
const CODE =
  /\.(ya?ml|json|toml|ini|cfg|env|py|[cm]?[jt]sx?|sh|ps1|sql|css|html?|xml|go|rs|java|kt|swift|c|h|cpp|cs|php|rb|csv|lock|log|txt)$/i;

/** `file`: the one it was asked for, when it was one. */
export function Result({ read: { shape, cut }, file = "" }: { read: Read; file?: string }) {
  const { t } = useTranslation();
  const some = shape.kind === "list" ? shape.list : shape.kind === "table" ? shape : null;
  const shown =
    shape.kind === "list" ? shape.list.items.length : some ? (some as Table).rows.length : 0;
  const total = some?.total ?? 0;
  return (
    <>
      {shape.kind === "text" && CODE.test(file) ? (
        <CodeBlock code={shape.text} info={fileExtension(file)} />
      ) : (
        <Drawn shape={shape} />
      )}
      {total > shown ? (
        <Quiet>{t("results.total", { total: formatNumber(total), shown })}</Quiet>
      ) : cut ? (
        <Quiet>{shown ? t("results.cutList", { count: shown }) : t("results.cut")}</Quiet>
      ) : null}
    </>
  );
}
type Table = Extract<Shape, { kind: "table" }>;

function Drawn({ shape }: { shape: Shape }) {
  const { t } = useTranslation();
  switch (shape.kind) {
    case "nothing":
      return <Quiet>{t("results.nothing")}</Quiet>;
    case "wrong":
      return <Trouble why={shape.text} />;
    case "text":
      return (
        <Fold long={isLong(shape.text)}>
          <Markdown text={shape.text} />
        </Fold>
      );
    case "pictures":
      return (
        <>
          <Pictures uris={shape.pictures} />
          {shape.text ? <Markdown text={shape.text} /> : null}
        </>
      );
    case "values":
      return <Several values={shape.values} />;
    case "table":
      return (
        <>
          {shape.around ? <Fields thing={shape.around} /> : null}
          <DataTable {...shape} name={shape.around ? shape.name : undefined} />
        </>
      );
    case "list":
      return <Records list={shape.list} name={shape.name} />;
    case "thing":
      return <Fields thing={shape.thing} />;
  }
}

/** A page of its own never opens an envelope away: what was tapped is what is shown. */
const inside = (value: unknown): Shape =>
  isRecord(value) ? { kind: "thing", thing: value } : shapeOfValue(value);

function Several({ values }: { values: unknown[] }) {
  const { look } = usePlace();
  const brief = useBrief();
  if (values.every(isPlain))
    return values.some((value) => String(value).length > 40) ? (
      <View style={styles.values}>
        {values.map((value, index) => (
          <Value key={index} value={value} />
        ))}
      </View>
    ) : (
      <Chips values={values} />
    );
  return (
    <Lines>
      {values.map((value, index) => (
        <Line
          key={index}
          title={isPlain(value) ? String(value) : brief(value)}
          onPress={
            isPlain(value)
              ? undefined
              : () =>
                  look({
                    kind: "page",
                    title: `${index + 1}`,
                    body: <Drawn shape={inside(value)} />,
                  })
          }
        />
      ))}
    </Lines>
  );
}

/** All that one thing says: what a person reads first, and what only a machine needs behind one line. */
function Fields({ thing }: { thing: JsonRecord }) {
  const { t } = useTranslation();
  const { look } = usePlace();
  const brief = useBrief();
  const [all, setAll] = useState(false);
  const full = Object.entries(soften(thing)).filter(([, value]) => !isEmpty(value));
  const isPage = (name: string, value: unknown) =>
    /^(url|html_url|link)$/.test(name) && !/^https?:\/\/api\./.test(String(value));
  const forMachines = full.filter(
    ([name, value]) => isPlain(value) && MACHINE.test(name) && !isPage(name, value),
  );
  const rest = full.filter((entry) => !forMachines.includes(entry));
  const here = rest.length ? rest : forMachines;
  const flat = here.filter(
    ([, value]) => isPlain(value) || (Array.isArray(value) && value.every(isPlain)),
  );
  const deep = here.filter((entry) => !flat.includes(entry));
  return (
    <>
      {flat.length ? (
        <View style={styles.fields}>
          {flat.map(([name, value]) => (
            <Field
              key={name}
              name={name}
              wide={Array.isArray(value) || String(value).length > HALF}
            >
              {Array.isArray(value) ? (
                <Chips values={value} />
              ) : (
                <Value value={value} name={name} />
              )}
            </Field>
          ))}
        </View>
      ) : null}
      {deep.length ? (
        <Lines>
          {deep.map(([name, value]) => (
            <Line
              key={name}
              named
              title={humaniseName(name)}
              text={brief(value)}
              onPress={() =>
                look({
                  kind: "page",
                  title: humaniseName(name),
                  body: <Drawn shape={inside(value)} />,
                })
              }
            />
          ))}
        </Lines>
      ) : null}
      {rest.length && forMachines.length ? (
        all ? (
          <View style={styles.fields}>
            {forMachines.map(([name, value]) => (
              <Field key={name} name={name} wide>
                {isAddress(value) ? (
                  <Value value={value} />
                ) : (
                  <Txt variant="small" selectable style={styles.mono}>
                    {String(value)}
                  </Txt>
                )}
              </Field>
            ))}
          </View>
        ) : (
          <More quiet onPress={() => setAll(true)}>
            {t("results.technical", { count: forMachines.length })}
          </More>
        )
      ) : null}
    </>
  );
}

type FieldProps = { name: string; wide: boolean; children: React.ReactNode };
const Field = ({ name, wide, children }: FieldProps) => (
  <View style={wide ? styles.wide : styles.half}>
    <Quiet>{humaniseName(name)}</Quiet>
    {children}
  </View>
);

function Records({ list, name }: { list: RecordList; name?: string }) {
  const { t } = useTranslation();
  const { look } = usePlace();
  const [all, setAll] = useState(false);
  const items = list.items.map(soften);
  return (
    <>
      {list.details ? <Fields thing={list.details} /> : null}
      <View style={styles.records}>
        {name ? <Txt variant="label">{humaniseName(name)}</Txt> : null}
        <Quiet>{t("results.found", { count: items.length })}</Quiet>
        <Lines>
          {(all ? items : items.slice(0, FEW)).map((record, index) => {
            const { title, text, facts, href } = recordRow(record, index);
            const open = () =>
              look({
                ...{ kind: "page", title, under: href ? citationHostname(href) : undefined },
                body: (
                  <>
                    <Fields thing={without(record, [title, href])} />
                    {href ? <OpenPage href={href} /> : null}
                  </>
                ),
              });
            return (
              <Line key={index} named title={title} text={text} facts={facts} onPress={open} />
            );
          })}
        </Lines>
        {items.length > FEW && !all ? (
          <More onPress={() => setAll(true)}>{t("results.allCount", { count: items.length })}</More>
        ) : null}
      </View>
    </>
  );
}

/** Its name is over the page already, and its address under it. */
const without = (record: JsonRecord, said: unknown[]): JsonRecord =>
  Object.fromEntries(Object.entries(record).filter(([, value]) => !said.includes(value)));

function OpenPage({ href }: { href: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => openLink(href)}
      style={({ pressed }) => [
        styles.open,
        { borderColor: colors.ink, opacity: pressed ? 0.5 : 1 },
      ]}
    >
      <Txt variant="label">{t("results.openPage")}</Txt>
      <Icon name="outside" size={16} color={colors.ink} />
    </Pressable>
  );
}

/** What it was asked, for a tool nobody has words for. */
export function Request({ args }: { args: JsonRecord }) {
  const { t } = useTranslation();
  const say = useSay();
  const [all, setAll] = useState(false);
  const given = Object.entries(args).filter(([, value]) => !isEmpty(value));
  const wish = given.find(([name]) => WISH.test(name));
  const main = wish ?? given[0];
  if (!main) return null;
  const more = given.filter((one) => one !== main);
  const words = ([name, value]: [string, unknown]): string =>
    isPlain(value)
      ? say(value, name)
      : Array.isArray(value) && value.every(isPlain)
        ? value.join(", ")
        : JSON.stringify(value)
            .replace(/["{}[\]]/g, "")
            .replace(/([,:])/g, "$1 ");
  return (
    <View>
      <Quiet>{wish ? t("results.asked") : humaniseName(main[0])}</Quiet>
      <Txt numberOfLines={all ? undefined : 3} selectable>
        {words(main)}
      </Txt>
      {more.length === 0 ? null : all ? (
        <View style={[styles.fields, styles.below]}>
          {more.map((one) => (
            <Field key={one[0]} name={one[0]} wide={words(one).length > HALF}>
              <Txt selectable>{words(one)}</Txt>
            </Field>
          ))}
        </View>
      ) : (
        <More quiet onPress={() => setAll(true)}>
          {t("results.more", { count: more.length })}
        </More>
      )}
    </View>
  );
}
const WISH = /^(query|queries|q|search|question|prompt|urls?|path|title|name|text|sql)$/i;

const styles = StyleSheet.create({
  values: { gap: 10 },
  fields: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  half: { width: "50%", paddingRight: spacing.md },
  wide: { width: "100%", gap: 2 },
  below: { marginTop: 10 },
  records: { gap: 6 },
  mono: { fontFamily: fonts.mono },
  open: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.sm,
    minHeight: TOUCH + 2,
    paddingHorizontal: 18,
    borderRadius: 23,
    borderWidth: 1.5,
  },
});
