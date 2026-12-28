<p align="center">
  <img src="public/wordmark.webp" alt="Heureuse Heure" width="420">
</p>

# Heureuse Heure（痾呵痾呵）

Party games for people in the same room. The host opens a room on a computer or TV, and guests join on their phones with a QR code or a six-digit room code. Nobody installs an app or makes an account.

**Try it:** [staging.heureuse.donkeylee.com](https://staging.heureuse.donkeylee.com) is the test version. The first visit after a quiet period can take about a minute, because the free server has to wake up. The website says so while you wait.

## Games

| Game             | Players                 | Status                                |
| ---------------- | ----------------------- | ------------------------------------- |
| **Fishbowl**     | 4 or more, in two teams | Playable                              |
| **Picture Quiz** | 1 host and players      | [Planned](docs/REALTIME_GAME_SPEC.md) |

### How Fishbowl works

Everyone secretly writes the names of famous people or characters. All names go into one bowl, and the same names are played three times:

1. **Describe it:** say anything, except the name itself.
2. **One word:** say one word only.
3. **Act it out:** no words and no sounds.

Teams take turns. One person sees a name on their phone and gives clues, and their team guesses as many names as they can before the time is up. The most points after three rounds wins.

The host's page shows the scores and the clock, and stays safe for everyone to see during a turn. Between turns the host can fix the score, replace someone who is away or close the room. A host who wants to play joins with a phone like everyone else.

The [Fishbowl specification](docs/FISHBOWL_SPEC.md) has all the rules.

## Development

You need Node.js 22 (`nvm use`), the pnpm version pinned in `package.json`, and Docker.

```sh
pnpm install --frozen-lockfile
pnpm db:up      # PostgreSQL and Redis in Docker, on ports 54329 and 56379
pnpm dev        # website on port 5173 and API on port 3001
```

To play with phones, connect them to the same network and open the `Network` address that `pnpm dev` prints. The QR code uses the address the host opened, so `localhost` does not work for phones.

### Checks

All of them except `pnpm test` need `pnpm db:up` first.

```sh
pnpm format     # lays out every file the same way
pnpm check      # layout, types, lint, tests, production build and bundle check
pnpm test       # only the rules and other tests without a database
pnpm test:db    # only the tests with PostgreSQL and Redis
pnpm test:e2e   # a host and phones in the installed Chrome, not part of check
pnpm test:load  # stops one of two servers under 1,000 simulated devices
```

### Where things are

| Folder                                    | Contents                                                         |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `src/app`                                 | Website: React, styled-components and Vite                       |
| `src/api`                                 | Server: Node.js, Socket.IO, PostgreSQL and optional Redis        |
| `src/modules`                             | Game rules and message formats, without network or database code |
| `src/constants`, `src/types`, `src/utils` | Code that website and server share                               |
| `tests`                                   | Tests of the rules, website, server, recovery and load           |
| `infra`, `scripts`                        | Hosting settings, release and build checks                       |

The server decides everything that counts: the clock, the score and who may see a name. Phones only show what it sends them. All text on the website is in [text.ts](src/app/text.ts).

### Local photos

`src/app/assets` holds photos that are not cleared for publication. Only the slideshow at `/slideshow` uses them, and it exists only on the development server. `pnpm check:bundle` fails if a production build contains any of them.

## Deployment

The website runs on Vercel and the API on Render.

1. Merge changes into `main`. They go to Staging automatically.
2. Review Staging.
3. Run [Prepare release](https://github.com/Donkey0322/heureuse-heure/actions/workflows/release.yml) on `main`, and merge the PR it opens into `production`.

The [live site](https://heureuse.donkeylee.com) and [Staging](https://staging.heureuse.donkeylee.com) are online. [Deployment](docs/DEPLOYMENT.md) explains the setup, releases and what to do when something goes wrong.

## Documents

- [Fishbowl specification](docs/FISHBOWL_SPEC.md): rules, screens, recovery and test evidence
- [Real-time game specification](docs/REALTIME_GAME_SPEC.md): rooms and connections shared by all games, and the plan for Picture Quiz
- [Project context](docs/PROJECT_CONTEXT.md): goals, decisions and costs
- [Deployment](docs/DEPLOYMENT.md): hosting and releases
