/**
 * Packs the avatars' stage into one page that loads nothing from outside.
 * `node scripts/stage-build.mjs` writes it, `… check` says whether it is up to date.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";

const root = new URL("../", import.meta.url);
const target = new URL("assets/avatar/stage.html", root);
const { outputFiles } = await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: ["stage/main.ts"],
  tsconfig: "stage/tsconfig.json",
  ...{ bundle: true, minify: true, write: false, format: "iife", target: "es2022" },
  ...{ charset: "utf8", legalComments: "none", loader: { ".webp": "dataurl" } },
});
const script = outputFiles[0].text.replaceAll("</script", "<\\/script");
const policy =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src data: blob:";
const page = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>
html, body { margin: 0; height: 100%; overflow: hidden; background: transparent; }
canvas { display: block; width: 100%; height: 100%; touch-action: none; -webkit-tap-highlight-color: transparent; }
</style>
</head>
<body>
<canvas></canvas>
<script>${script}</script>
</body>
</html>
`;

if (process.argv[2] === "check") {
  const kept = await readFile(target, "utf8").catch(() => "");
  if (kept !== page) {
    console.error("The avatars' stage is out of date: run `npm run stage:build`.");
    process.exit(1);
  }
  console.log("The avatars' stage is up to date.");
} else {
  await writeFile(target, page);
  console.log(`Packed the stage: ${Math.round(page.length / 1024)} KB.`);
}
