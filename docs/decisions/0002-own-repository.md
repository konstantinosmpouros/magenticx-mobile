# 2. Its own repository, with a synced core

**Date:** 2026-12-22 · **Status:** accepted

## Context

The app lives beside the platform, not inside it: other tools, another release rhythm (stores, not Docker), another design. It still needs the platform's logic.

## Options

| | One repository | A published package | **Copy at a commit, verified** |
| --- | --- | --- | --- |
| Repos stay independent | No | Yes | Yes |
| Changes needed in the platform | Large | Restructure and publish on every change | None |
| Seeing what changed | Git | Version numbers | The diff |
| Risk | Two release flows tangled | Work before any value | Forgetting to sync |

## Decision

`npm run core:sync` copies the files from one platform commit and records their hashes; CI refuses hand edits. See [shared-core.md](../architecture/shared-core.md).

## Consequences

- The app gets a platform fix when someone syncs, not by itself. Sync before every release.
- The bridge must stay compatible with apps already on phones: people update late, so an API the app uses cannot change overnight.
- When a desktop app or another client needs the same logic, move it into a package. The entry list in `core.manifest.json` is then that package's content.
