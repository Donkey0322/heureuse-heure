# Heureuse Heure（痾呵痾呵）

Heureuse Heure is a browser-based party game platform for live events. Hosts choose a game and open a room. Guests scan a QR code or enter a PIN to join on their phones.

[Fishbowl](docs/FISHBOWL_SPEC.md) can be played from start to finish: everyone secretly writes names, and two teams guess the same names in three rounds. The host's page shows the scores on a TV. [Picture Quiz](docs/REALTIME_GAME_SPEC.md) follows.

[GitHub repository](https://github.com/Donkey0322/heureuse-heure) · [Project context](docs/PROJECT_CONTEXT.md) · [Real-time game specification](docs/REALTIME_GAME_SPEC.md)

## Deployment

Merge features into `main` and review [Staging](https://staging.heureuse.donkeylee.com). When ready, run [Prepare release](https://github.com/Donkey0322/heureuse-heure/actions/workflows/release.yml) on `main` and merge the PR it opens into `production` to go live. The website runs on Vercel and the API on Render.

Staging is online. The live API is not set up yet, see [Deployment](docs/DEPLOYMENT.md).

## Development

Use Node.js 22 (`nvm use`) and the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm db:up      # local PostgreSQL and Redis in Docker, on ports 54329 and 56379
pnpm dev        # website on port 5173 and API on port 3001
pnpm check      # type check, lint, tests, production build and bundle check
pnpm test:db    # only the tests that need PostgreSQL and Redis
pnpm test:e2e   # browser tests, using the installed Chrome
pnpm test:load  # kill one of two servers under 1,000 simulated devices
pnpm preview    # serve the production build
```

To try it with phones, connect them to the same network and open the `Network` address that `pnpm dev` prints. The QR code uses the address the host opened.

The local picture slideshow is at `/slideshow`. It uses local photos and exists only on the development server. `pnpm check` needs the database to be running. `pnpm check:bundle` fails if a production build contains any of them.
