/** What a tool found, wrote or changed in files. */
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import {
  basename,
  fileExtension,
  fileIcon,
  fileTypeOf,
  parseGrep,
  relativePath,
  splitRelative,
  undoDoubleEscaping,
} from "@/core";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import type { IconName } from "@/shared/ui/Icon";
import { CodeBlock, Markdown } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";

import { usePlace } from "../../look";
import { Fold, isLong, Line, Lines, monoStyle, Quiet, Trouble } from "./bits";

export const iconOf = (path: string): IconName =>
  path.endsWith("/") ? "folder" : (fileIcon(fileTypeOf("", path), path) as IconName);

/** Folders first. `from`: where it looked, which is not said again with each of them. */
export function Files({ paths, from, end }: { paths: string[]; from: string; end?: string[] }) {
  const rows = paths
    .map((path, index) => ({ path, end: end?.[index] }))
    .sort((a, b) => Number(b.path.endsWith("/")) - Number(a.path.endsWith("/")));
  return (
    <Lines>
      {rows.map((row) => {
        const { name, dir } = splitRelative(relativePath(row.path.replace(/\/$/, ""), from));
        return (
          <Line key={row.path} icon={iconOf(row.path)} title={name} text={dir} end={row.end} />
        );
      })}
    </Lines>
  );
}

export function FileText({ path, text }: { path: string; text: string }) {
  if (!/\.(md|markdown)$/i.test(path)) return <CodeBlock code={text} info={fileExtension(path)} />;
  return (
    <Fold long={isLong(text)}>
      <Markdown text={text.replace(/^---\n[^]*?\n---\n?/, "")} />
    </Fold>
  );
}

type FoundIn = Extract<NonNullable<ReturnType<typeof parseGrep>>, { mode: "content" }>["files"];

/** The words it looked for stand out. They are looked for as they are, never as a pattern. */
function FoundLines({ lines, words }: { lines: FoundIn[number]["lines"]; words: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const hit = { backgroundColor: colors.ink, color: colors.onInk };
  return (
    <View style={styles.lines}>
      {lines.map(({ line, text }) => (
        <View key={line}>
          <Quiet>{t("results.line", { number: line })}</Quiet>
          <Txt variant="small" selectable style={monoStyle}>
            {(words ? text.trim().split(words) : [text.trim()]).map((part, index) => (
              <Text key={index}>
                {index > 0 ? <Text style={hit}>{words}</Text> : null}
                {part}
              </Text>
            ))}
          </Txt>
        </View>
      ))}
    </View>
  );
}

type SearchedProps = {
  found: NonNullable<ReturnType<typeof parseGrep>>;
  from: string;
  words: string;
};

export function Searched({ found, from, words }: SearchedProps) {
  const { t } = useTranslation();
  const { look } = usePlace();
  if (found.mode === "files") return <Files paths={found.files} from={from} />;
  if (found.mode === "count")
    return (
      <Files
        paths={found.counts.map(({ path }) => path)}
        end={found.counts.map(({ count }) => String(count))}
        from={from}
      />
    );
  if (found.files.length === 1) return <FoundLines lines={found.files[0].lines} words={words} />;
  return (
    <Lines>
      {found.files.map(({ path, lines }) => (
        <Line
          key={path}
          icon={iconOf(path)}
          title={basename(path)}
          text={t("results.matches", { count: lines.length })}
          onPress={() =>
            look({
              ...{ kind: "page", title: basename(path) },
              body: <FoundLines lines={lines} words={words} />,
            })
          }
        />
      ))}
    </Lines>
  );
}

/** `tried`: it was not done, so nothing in it stands out as new. */
export function Change({ from, to, tried = false }: { from: string; to: string; tried?: boolean }) {
  const { colors } = useTheme();
  const rows = [
    ...from.split("\n").map((text) => ({ text, added: false })),
    ...to.split("\n").map((text) => ({ text, added: true })),
  ];
  return (
    <Fold long={rows.length > 24}>
      <View style={[styles.change, { backgroundColor: colors.soft }]}>
        {rows.map(({ text, added }, index) => {
          const loud = added && !tried;
          const color = loud ? "onInk" : added ? "ink" : "muted";
          return (
            <View key={index} style={[styles.row, loud && { backgroundColor: colors.ink }]}>
              <Txt variant="small" color={color} style={monoStyle}>
                {added ? "+" : "−"}
              </Txt>
              <Txt variant="small" color={color} selectable style={[monoStyle, styles.words]}>
                {/^\s*/.exec(text)?.[0]}
                <Text style={added ? undefined : styles.gone}>{text.trimStart() || " "}</Text>
              </Txt>
            </View>
          );
        })}
      </View>
    </Fold>
  );
}

export function NotChanged({ why, from, to }: { why: string; from: string; to: string }) {
  const { t } = useTranslation();
  return (
    <>
      <Trouble title={t("results.notChanged")} why={why} />
      <View style={styles.tried}>
        <Quiet>{t("results.tried")}</Quiet>
        <Change from={from} to={to} tried />
      </View>
    </>
  );
}

type SkillFile = { path?: unknown; content?: unknown };

export function SkillParts({ args }: { args: Record<string, unknown> }) {
  const { t } = useTranslation();
  const { look } = usePlace();
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const files = Array.isArray(args.files) ? (args.files as SkillFile[]) : [];
  const parts = [
    {
      ...{ icon: "file" as IconName, title: t("results.instructions") },
      body: <Markdown text={undoDoubleEscaping(text(args.instructions))} />,
    },
    ...files.map(({ path, content }) => ({
      ...{ icon: iconOf(text(path)), title: basename(text(path)) },
      body: <FileText path={text(path)} text={text(content)} />,
    })),
  ];
  return (
    <>
      {args.description ? <Txt selectable>{text(args.description)}</Txt> : null}
      <Lines>
        {parts.map(({ icon, title, body }, index) => (
          <Line
            key={index}
            icon={icon}
            title={title}
            onPress={() => look({ kind: "page", title, body })}
          />
        ))}
      </Lines>
    </>
  );
}

const styles = StyleSheet.create({
  lines: { gap: 14 },
  change: { borderRadius: radius.inner, overflow: "hidden", paddingVertical: 10 },
  row: { flexDirection: "row", gap: 10, paddingVertical: 2, paddingHorizontal: 18 },
  words: { flex: 1 },
  gone: { textDecorationLine: "line-through" },
  tried: { gap: spacing.sm },
});
