/**
 * Brings the platform's pure logic into this repo, and proves nobody edited it.
 *
 *   npm run core:sync            copy from the platform's `main`
 *   npm run core:sync -- <ref>   copy from another commit, branch or tag
 *   npm run core:check           compare the copies with their recorded hashes
 *
 * `core.manifest.json` names the entry files. The script follows their imports,
 * copies every file they need, and records the commit and a hash per file.
 *
 * It reads committed content through git (never the working tree), so a copy can
 * always be traced to a commit. Three things stop a sync:
 *   - a file that touches the browser at run time and has no adapter,
 *   - an npm package this app does not have,
 *   - an import that leads nowhere.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = path.join(ROOT, "core.manifest.json");
const CODE_DIR = "src/core/platform";
const TEST_DIR = "tests/core/platform";

const HEADER =
  "// Copied from the platform by `npm run core:sync`. Do not edit: change it there, then sync.\n";

/** Browser objects. Type names such as HTMLElement are fine: they vanish at build time. So is `document[1]`, a list that happens to have the name. */
const BROWSER =
  /(?<![\w.$])(?:document|window|navigator|localStorage|sessionStorage|indexedDB)\s*(?:\.|\[(?!\d))|\bimport\.meta\b/;

const IMPORT = /((?<!["'.])(?:\bfrom|\bimport)\s*\(?\s*)(["'])([^"'\n]+)\2/g;

class SyncError extends Error {}

const readManifest = () => JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const hash = (text) => createHash("sha256").update(text).digest("hex");
const withoutComments = (code) =>
  code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/** Every file under `dir`, as repo-relative paths with forward slashes. */
function listFiles(dir) {
  const absolute = path.join(ROOT, dir);
  if (!fs.existsSync(absolute)) return [];
  return fs
    .readdirSync(absolute, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(ROOT, path.join(entry.parentPath, entry.name)).replaceAll("\\", "/"),
    );
}

/** Reads the platform repo at one commit. */
function openPlatform(ref) {
  const dir = path.resolve(ROOT, process.env.MAGENTICX_PLATFORM_DIR ?? "../magenticx");
  const git = (...args) =>
    execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  let commit;
  try {
    commit = git("rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`).trim();
  } catch {
    throw new SyncError(`Cannot find "${ref}" in the platform repo at ${dir}.`);
  }
  const files = new Set(git("ls-tree", "-r", "--name-only", commit).split("\n"));
  return {
    commit,
    has: (file) => files.has(file),
    read: (file) => git("show", `${commit}:${file}`),
  };
}

function sync(ref) {
  const manifest = readManifest();
  const { sourceRoot, testRoot, entries, tests, adapters, typeOnlyPackages } = manifest;
  const platform = openPlatform(ref);
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const packages = new Set([...Object.keys(pkg.dependencies), ...typeOnlyPackages]);
  const problems = [];
  const output = new Map();
  const queue = [...entries];
  const queued = new Set(queue);

  /** The platform module an import points to, without extension; null for an npm package. */
  const moduleOf = (file, specifier) => {
    if (specifier.startsWith("@/")) return specifier.slice(2);
    if (specifier.startsWith(".")) return path.posix.join(path.posix.dirname(file), specifier);
    return null;
  };

  const resolveFile = (module) =>
    [module, `${module}.ts`, `${module}.tsx`, `${module}/index.ts`].find(
      (candidate) => /\.tsx?$/.test(candidate) && platform.has(`${sourceRoot}/${candidate}`),
    );

  /** Point one file's imports at their place here, and queue what they need. */
  const rewrite = (file, code, isTest) => {
    // Comments may contain the word "from" and a quoted string: only real imports count.
    const real = new Set([...withoutComments(code).matchAll(IMPORT)].map((match) => match[3]));
    return code.replace(IMPORT, (whole, lead, quote, specifier) => {
      if (!real.has(specifier)) return whole;
      if (isTest && specifier === "vitest") return `${lead}${quote}../vitest${quote}`;
      const module = moduleOf(file, specifier);
      if (module === null) {
        // A web package whose values are used, not only its types.
        if (adapters[specifier]) return `${lead}${quote}${adapters[specifier]}${quote}`;
        const name = specifier
          .split("/")
          .slice(0, specifier.startsWith("@") ? 2 : 1)
          .join("/");
        if (!packages.has(name)) problems.push(`${file}: package "${name}" is not in this app`);
        return whole;
      }
      if (adapters[module]) return `${lead}${quote}${adapters[module]}${quote}`;
      const target = resolveFile(module);
      if (!target) {
        problems.push(`${file}: cannot resolve "${specifier}"`);
        return whole;
      }
      if (!queued.has(target)) {
        if (isTest) problems.push(`${file}: tests "${target}", which no entry brings in`);
        queued.add(target);
        queue.push(target);
      }
      return specifier.startsWith("@/")
        ? `${lead}${quote}@/core/platform/${specifier.slice(2)}${quote}`
        : whole;
    });
  };

  while (queue.length > 0) {
    const file = queue.shift();
    if (!platform.has(`${sourceRoot}/${file}`)) {
      problems.push(`${file}: not in the platform at ${platform.commit.slice(0, 8)}`);
      continue;
    }
    const code = platform.read(`${sourceRoot}/${file}`).replaceAll("\r\n", "\n");
    if (BROWSER.test(withoutComments(code)))
      problems.push(`${file}: uses the browser. Give it an adapter`);
    output.set(`${CODE_DIR}/${file}`, HEADER + rewrite(file, code, false));
  }
  for (const test of tests) {
    if (!platform.has(`${testRoot}/${test}`)) {
      problems.push(`${test}: test not in the platform`);
      continue;
    }
    const code = platform.read(`${testRoot}/${test}`).replaceAll("\r\n", "\n");
    output.set(`${TEST_DIR}/${test}`, HEADER + rewrite(test, code, true));
  }
  // Nothing is written unless everything is right, so a failed sync leaves the old copy whole.
  if (problems.length > 0) throw new SyncError(problems.join("\n"));

  const files = {};
  for (const [file, code] of [...output].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const absolute = path.join(ROOT, file);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, code);
    files[file] = hash(code);
  }
  for (const file of [...listFiles(CODE_DIR), ...listFiles(TEST_DIR)])
    if (!output.has(file)) fs.rmSync(path.join(ROOT, file));
  const next = { ...manifest, commit: platform.commit, files };
  fs.writeFileSync(MANIFEST, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Synced ${output.size} files from the platform at ${platform.commit.slice(0, 8)}.`);
}

function check() {
  const { files, commit } = readManifest();
  const present = new Set([...listFiles(CODE_DIR), ...listFiles(TEST_DIR)]);
  const problems = [];
  for (const [file, expected] of Object.entries(files)) {
    if (!present.delete(file)) problems.push(`${file}: missing`);
    else if (hash(fs.readFileSync(path.join(ROOT, file), "utf8")) !== expected)
      problems.push(`${file}: edited by hand`);
  }
  for (const file of present) problems.push(`${file}: not from the platform`);
  if (problems.length > 0)
    throw new SyncError(
      `${problems.join("\n")}\nChange the platform and run \`npm run core:sync\`.`,
    );
  console.log(`${Object.keys(files).length} files match the platform at ${commit.slice(0, 8)}.`);
}

const [command, ref = "main"] = process.argv.slice(2);
try {
  if (command === "sync") sync(ref);
  else if (command === "check") check();
  else throw new SyncError("Usage: core-sync.mjs sync [ref] | check");
} catch (error) {
  if (!(error instanceof SyncError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
