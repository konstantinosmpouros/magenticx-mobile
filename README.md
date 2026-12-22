# magenticX mobile

The iPhone and Android app of [magenticX](https://github.com/konstantinosmpouros/magenticx): chat with your agents, talk to them, and approve what they ask, from your phone.

It is its own product with its own design. It talks to the same platform and follows the same rules for conversations, answers and approvals.

**Status:** sign-in, conversations, live answers, approvals and questions are real, against the local platform. Voice and push notifications come next.

## Start

You need Node 22.13 or newer. No Android Studio and no Mac are needed to begin.

```bash
npm install
cp .env.example .env
npm start
```

Scan the code with **Expo Go** on your phone, or press `w` to look at it in a browser. Phone on USB, sign-in, emulators: [docs/development/setup.md](docs/development/setup.md).

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Runs the app with live reload |
| `npm run check` | Everything CI runs: core, format, lint, types, tests |
| `npm test` | Unit tests |
| `npm run core:sync` | Brings the platform's latest logic in |
| `npm run core:check` | Proves nobody edited the copied logic |

## How it is built

```mermaid
flowchart LR
    subgraph Phone["This app"]
      direction TB
      R["app<br/>routes"] --> F["features<br/>chat, voice, approvals…"] --> S["shared<br/>design, language, settings"] --> C["core<br/>the platform's logic"]
    end
    P["magenticx repo"] -. "npm run core:sync" .-> C
    Phone -- "HTTPS + live stream" --> B["the platform<br/>agents.magenticx.com"]
```

Expo and React Native, in TypeScript. The look is ours and native. The logic behind it (how an answer is assembled, how approvals work, the API contracts) is copied from the platform at a known commit, so the two never drift apart.

## Documents

| Read | For |
| --- | --- |
| [CLAUDE.md](CLAUDE.md) | The rules of this codebase |
| [Overview](docs/architecture/overview.md) | Layers, folders, where things go |
| [Shared core](docs/architecture/shared-core.md) | How the platform's logic gets here |
| [Platform contract](docs/architecture/platform-contract.md) | What the app needs from the platform, and what is missing there |
| [Design](docs/development/design.md) | What is decided about the look |
| [Setup](docs/development/setup.md) | Phones, emulators, the local stack |
| [Releasing](docs/development/releasing.md) | Builds, stores, accounts |
| [Decisions](docs/decisions) | Why it is built this way |

## License

[MIT](LICENSE)
