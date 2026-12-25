# Heureuse Heure（痾呵痾呵）

Heureuse Heure is a browser-based party game platform for live events. Hosts choose a game and open a room. Guests scan a QR code or enter a PIN to join on their phones.

The site currently shows a landing page. [Fishbowl](docs/FISHBOWL_SPEC.md), a team guessing game with player-submitted prompts, comes first. [Picture Quiz](docs/REALTIME_GAME_SPEC.md) follows.

[GitHub repository](https://github.com/Donkey0322/heureuse-heure) · [Project context](docs/PROJECT_CONTEXT.md) · [Real-time game specification](docs/REALTIME_GAME_SPEC.md)

## Development

Use Node.js 22 (`nvm use`) and the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm db:up      # local PostgreSQL in Docker, on port 54329
pnpm dev        # landing page at /, local picture slideshow at /slideshow
pnpm check      # type check, lint, tests, production build and bundle check
pnpm test:db    # only the tests that need PostgreSQL
pnpm preview    # serve the production build
```

The slideshow uses local photos and exists only on the development server. `pnpm check` needs the database to be running. `pnpm check:bundle` fails if a production build contains any of them.
