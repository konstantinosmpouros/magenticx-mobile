# Shared core

An answer on magenticX is not text. It is a stream of events (thinking, tools, sub-agents, approvals, charts, sources) folded into a timeline by about 6,000 lines of tested rules. Writing them again for the phone would mean two versions that slowly disagree. So the app uses **the same files**.

```mermaid
flowchart LR
    M["core.manifest.json<br/>entry files + tests"] --> S["npm run core:sync"]
    P[("magenticx repo<br/>at one commit")] --> S
    S -->|"files and all they import"| C["src/core/platform"]
    S -->|"their tests"| T["tests/core/platform"]
    A["src/core/adapters"] -. "replace browser modules" .-> C
    C --> I["src/core/index.ts"] --> F["features"]
```

## What the script does

1. Reads the platform through git at one commit (its `main`, or the ref you give), never the working tree.
2. Follows the imports of every entry file and copies all of them, pointing `@/…` at the copies.
3. Swaps the modules listed under `adapters` for ours.
4. Copies the platform's own tests of that logic, so they run here on every check.
5. Writes the commit and a hash per file into `core.manifest.json`.

It stops, and changes nothing, when a file uses the browser without an adapter, needs a package the app does not have, or imports something missing.

`npm run core:check` compares the copies with their hashes. It needs no platform repo, so CI runs it.

## Taking a newer version

```bash
npm run core:sync            # the platform's main
npm run core:sync -- 3bb79388  # or one commit
npm run check
```

The diff of `src/core/platform/` is then exactly what changed in the platform. Sync before a release and when a feature needs something new. Prefer a commit that is already on GitHub, so anyone can trace it.

The platform is looked for in `../magenticx`; set `MAGENTICX_PLATFORM_DIR` for another place.

## Bringing in more

1. Add the file to `entries` in `core.manifest.json`, and its tests to `tests`.
2. Run the sync. If it names a browser module, write an adapter in `src/core/adapters/` that exports the same names, and map it under `adapters`.
3. Export what the app needs from `src/core/index.ts`.

### The platform's calls

Its typed API modules (`shared/lib/api/*`) are copied too, as each is needed. They all ask through one file, `shared/lib/http.ts`, and the adapter in its place hands every request to whoever carries it: `shared/session` says so once at start (`carryRequestsWith`), with the person's token. That way the core still knows nothing of the app.

The streams are carried in the same way (`carryStreamsWith`): the platform's own reconnecting stream lives on the browser's events, so `shared/workspace/listen.ts` does its work for a phone, with the same frames and the same reader. `inference-stream.ts` is not copied for the same reason; `follow.ts` stands in its place.

## Sharp edges

- A web package whose values are used gets an adapter too, under its own name: `lucide-react` is the names of the app's own drawings.
- The shared types mention other web packages (`framer-motion`, `platejs`, `shiki`). They are declared as opaque types in `src/core/platform-packages.d.ts` and never reach the app.
- The platform tests with Vitest, this app with Jest. `tests/core/vitest.ts` bridges the difference, and starts the words for the tests that read them.
- The app must keep `zod` and `@ag-ui/core` on the platform's major versions.
