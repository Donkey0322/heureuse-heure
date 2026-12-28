# Heureuse Heure — Project Context

**Repository** [`heureuse-heure`](https://github.com/Donkey0322/heureuse-heure)  
**Location** `docs/PROJECT_CONTEXT.md`  
**Project type** Browser-based party game platform for live events\
**Status** Fishbowl can be played from start to finish and survives the loss of one of two servers (F0–F3). Staging is online, the live site is not  
**Updated** 2026-12-27

> This document covers the catalog and shared rooms. [Picture Quiz](REALTIME_GAME_SPEC.md) and [Fishbowl](FISHBOWL_SPEC.md) define each game's rules and acceptance tests. Fishbowl is implemented. Picture Quiz is proposed.

## 1. Product vision

**Heureuse Heure（痾呵痾呵）** brings several party games together on one site. An organizer selects a game, adjusts its settings and opens a room. Guests scan a QR code or enter a PIN on their phones. The room takes each guest straight to the right game.

### Game catalog

Keep **Room code** entry visible alongside the game selection. Give each available game an original cover, short description, player requirements, equipment, estimated duration and supported actions. Enable an entry once its playable route is ready.

| Game                    | What the group does                                                                                 | How the host prepares                                                                        | Ways to play                            |
| ----------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------- |
| 看圖猜題 (Picture Quiz) | Guess a location or person as a photo expands.                                                      | Pick a pack and set the pace.                                                                | Host a room or try five solo questions. |
| Fishbowl                | Secretly write names, then guess the same names in three rounds: described, in one word, acted out. | Arrange two teams, set the number of names and the turn length, and show the scores on a TV. | Host a live group in earshot.           |

After the results, the host can select another game for the same room. Guests keep their nicknames and confirm participation again. Each match has its own rules, scores and recap. See the [shared room contract](REALTIME_GAME_SPEC.md#platform-room-contract).

The first audience to test is organizers of Taiwanese campus events, company socials and community gatherings. The interface is in English by default. Add a Traditional Chinese version before testing with these groups. Guests can already write in any language. A host should be able to prepare a session and run it without the developer in the room.

Example round — **「這是哪裡？」**

1. The first clue shows a small architectural detail. A player who recognizes it can commit now for up to 300 points.
2. The view widens. Players who waited now have more evidence and can earn 200 points.
3. The scene opens up for a final 100-point guess. Each player gets one answer across all three stages.
4. The host reveals the answer, sees where the crowd split and brings up the standings.

The project owner prioritizes **technical depth over delivery speed**. Demonstrate that a real audience can play through a service interruption and that an engineer can explain the resulting score from durable records. The proposed scoring values and thresholds are starting points for playtesting.

### Repository baseline

The following observations describe the working tree on 2026-12-27, after M0, the Fishbowl part of M1, F0–F3 and the second version of the Fishbowl rules.

- [App.tsx](../src/app/App.tsx) routes between the landing page with the [game catalog](../src/constants/catalog.ts) and PIN entry, the room settings, the host's page and the guest's page. Fishbowl can be opened. Picture Quiz is marked as coming soon.
- The original [slideshow](../src/app/dev/Slideshow.tsx) runs only on the development server at `/slideshow`. It shuffles local URLs, starts with a blank screen, advances by click or right arrow and prints filename-derived hints in the terminal.
- The slideshow reads `src/app/assets/地標/`. The five collections hold 729 images: 地標 (71), 卡通人物 (217), 明星 (218), 資管系 (130) and 運動選手 (93). Commit `9d41489` added them to Git and they are on `origin/main`. File counts say nothing about unique questions or publication rights.
- **Before making the repository public**, remove the collections from Git history as well as the working tree. Deleting the files in a new commit leaves the old copies reachable. Agree on a backup with the owner first.
- [package.json](../package.json) describes a single React 18, TypeScript and Vite app with a test runner. The earlier production build failure came from the terminal plugin, which now loads only on the development server. See [Vite configuration](../vite.config.ts) and the [M0 evidence](REALTIME_GAME_SPEC.md#m0--reproducible-baseline).
- The [Fishbowl rules](../src/modules/games/fishbowl/index.ts) and the server's [command transactions](../src/api/services/commands.ts) exist. Node.js runs the [server](../src/api/main.ts) without a build step. [tsx](https://tsx.is) resolves its `@/` paths. Section 5 describes the directories.
- All interface text is English and lives in [text.ts](../src/app/text.ts) and the catalog. A Traditional Chinese version is planned.
- Picture Quiz, a pack editor and the live site are planned work. Recovery and load were measured on one computer only.

## 2. Two connected product workflows

### A. Game selection and preparation

The host chooses a game before seeing its settings. Fishbowl collects prompts from the room during setup. Picture Quiz offers a cleared starter pack and a studio for custom photos.

An organizer uploads an authorized photo, frames three clues, writes four options, marks the answer and previews the question on a phone and projector. They save a draft, publish an immutable pack version for an allowed audience and open a room from that version.

```text
Private source + usage record
    -> draft question and crop rectangles
    -> three independently rendered clues
    -> preview, validate and publish a version
    -> room pins that version, its order and its rules
```

Hosts may revise a draft during an event. Running rooms retain the choices, clues and answer key they started with. An organizer can reuse a previous version for a later event.

### B. Live rooms and public play

```text
Host picks game -> opens room -> projector shows QR and temporary PIN
                -> players join with nicknames
                -> game-specific setup, play and scoring
                -> results -> switch games or end room

Public visitor -> five-question solo session -> results -> play again or host
```

In Fishbowl the host's own page is the shared screen, because it never contains a name. Picture Quiz uses a separate projector, a read-only audience view. There the host can see controls and submission counts privately. A phone shows the player's own answer receipt. After a reconnect each screen gets a fresh view appropriate to its role. Solo play reuses the same published content rules and scoring engine.

**Demo success** means a host can create a question, play it with a live audience, recover an interrupted submission and show why the player received exactly one score. A separate repeatable load run supplies the evidence for scale.

## 3. Product commitments and proposed architecture

| Area                    | Decision status     | Direction                                                                                                        |
| ----------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Outcome                 | Owner goal          | A playable online project with a substantial technical demonstration.                                            |
| Interaction             | Owner direction     | Real-time social play and an adjustable host interface. Use an original visual design.                           |
| Web                     | Existing foundation | Keep React, TypeScript and Vite. Split host, display, player and solo views.                                     |
| Catalog                 | Owner direction     | Multiple selectable games with shared hosting and joining.                                                       |
| Release order           | Owner direction     | Fishbowl first. Picture Quiz follows on the same room service.                                                   |
| Fishbowl                | Owner direction     | Two teams, secret names and three rounds. Clue givers count their own points and the host only sets up the room. |
| Picture Quiz            | Proposed            | Progressive reveal with one irreversible four-choice answer per round.                                           |
| Runtime                 | Proposed            | Node.js and Socket.IO, with versioned commands and role-specific snapshots.                                      |
| Consistency             | Proposed            | PostgreSQL transactions own timing decisions, submissions, scores and the outbox.                                |
| Cross-instance delivery | Owner direction     | Keep the two-replica recovery demonstration with Redis Streams. Run one replica for ordinary use.                |
| Web hosting             | Owner direction     | Vercel at `heureuse.donkeylee.com`.                                                                              |
| Release flow            | Owner direction     | `main` to staging, then a release PR into `production`, as in the portfolio.                                     |
| Service hosting         | Proposed            | Render in Singapore at `api.heureuse.donkeylee.com`, next to its database.                                       |
| Authoring               | Proposed            | Private originals, derived clue images, explicit audience scope and immutable versions.                          |
| Verification            | Proposed            | Deterministic rule tests, real database races, multi-browser journeys, controlled failure and load runs.         |

Identity provider, object store, framework for HTTP routes and monitoring vendor remain open. The repository pins pnpm and Node.js in `package.json`. Choose them against the release tests in the specification. Record any significant change to this baseline with its rationale.

### Hosting and cost

Vercel serves the static web client. Socket.IO, turn deadlines and the outbox worker need a long-running process, and the recovery demonstration needs a specific replica to terminate. Run those on Render. Keep the service and database in the same region.

| Setup                                | Contents                                           | Estimated monthly cost |
| ------------------------------------ | -------------------------------------------------- | ---------------------- |
| Staging and first playtests          | Free service and free PostgreSQL                   | $0                     |
| Live site between events             | Free service, PostgreSQL at $6                     | About $6               |
| Live events                          | One service at $7, PostgreSQL at $6                | About $13              |
| Recovery demonstration and load runs | Two services, PostgreSQL at $6, Redis at about $10 | About $30              |

Prices are in USD and were checked on 2026-12-25. Database storage adds $0.30 per GB, so the 1 GB set in `production.yaml` makes the live database $6.30. Without that setting Render creates 15 GB, for $10.50. The Redis price comes from a third-party summary. Vercel's free Hobby plan is for personal, non-commercial use only, so a paid event needs its Pro plan. Move PostgreSQL to the $19 tier if load runs show it is the bottleneck.

- A free Render service sleeps after 15 minutes without traffic and takes about one minute to wake. Meanwhile the website shows a waiting screen to anyone who opens or joins a room. A free database expires 30 days after creation. Use paid instances for real events. See [Render's free tier](https://render.com/docs/free).
- Avoid deploying during an event. A restart of the single replica interrupts connections while the turn clock keeps running.
- Measure round trips from Taiwanese mobile networks after the first deployment. Sockets use only the WebSocket transport, so the load balancer need not keep a client on one replica.
- Releases follow the same order as the owner's portfolio: `main` deploys to staging, and merging a release PR into `production` goes live. [Deployment](DEPLOYMENT.md) lists the steps, the settings and what is still unverified.
- Render allows one free database per workspace. Staging uses it, so the live site needs a paid one.

## 4. Product behavior and data principles

Every game uses shared room identity, versioned match rules, private role views and durable outcomes. Each game defines its timing, inputs and scoring. The following examples apply to Picture Quiz.

- **The host controls pacing.** Choose the pack, number of questions and stage duration in the lobby. During the game the host can close a question early, void it or advance after the reveal. Make the scoring consequence visible before voiding.
- **Players can trust the receipt.** Show pending, accepted, rejected and reconnecting states. An accepted answer survives a reload. A lost receipt can be recovered. Award points by stage and explain the outcome after reveal.
- **Players see only released clues.** Keep originals, future images, filename hints and answer keys outside the public client bundle. Publish only the derivatives and metadata allowed for the current audience and phase.
- **The event has a history.** Pin the pack, rules, question order and choice order. Keep a private timeline of phase changes and outcomes. Use pseudonymous identifiers for engineering evidence.
- **Public and private packs have different audiences.** A host's private event photos stay scoped to that event's authorized audience. The public catalog and solo demo use explicitly cleared content.
- **Claims need evidence.** Keep intended capacity, measured behavior in a named environment and actual public usage distinct. A simulation can demonstrate throughput. Real hosts and phones establish usability.

## 5. Repository shape

The owner chose a single package with the client in `src/app`, the server in `src/api` and shared code beside them.

```text
heureuse-heure/
├── src/
│   ├── app/                 browser client: pages, components, local photos
│   ├── api/                 server
│   │   ├── db/              connection, transactions and SQL migrations
│   │   └── services/        rooms, matches and command handling
│   ├── modules/             logic shared by the client and the server
│   │   ├── games/           game registry, replay and one directory per game
│   │   └── protocol/        validation of requests and commands
│   ├── constants/           game catalog and error codes
│   ├── types/               game interface and wire formats
│   └── utils/               small helpers without game knowledge
├── tests/                   app, modules, api, cluster, e2e, load and fixtures
├── infra/                   local dependencies, later staging and release
├── scripts/                 bundle check
└── docs/
    ├── PROJECT_CONTEXT.md
    ├── REALTIME_GAME_SPEC.md
    └── FISHBOWL_SPEC.md
```

`app` and `api` may import the shared directories. They must not import each other, and shared code must not import either of them, Node.js built-ins or React. `constants`, `types` and `utils` must not import `modules`. Put anything that only one game uses in that game's directory. [Oxlint](../.oxlintrc.json) enforces these rules for static and dynamic imports, which keeps server code out of the browser bundle. It also rejects promises that nobody awaits. [Prettier](../.prettierrc.json) decides the layout and the order of imports, and `pnpm check` fails if a file does not follow it. Write `@/` for `src/` instead of `../`, and `./` within a directory. Oxlint rejects anything else and corrects it in `src`. Add subdirectories as they gain runnable code.

## 6. First release roadmap

Fishbowl ships first. M0 and the shared parts of M1 serve both games. F0–F4 are the [Fishbowl milestones](FISHBOWL_SPEC.md#6-delivery-and-acceptance).

| Step | Work                                              | Result                                                      |
| ---- | ------------------------------------------------- | ----------------------------------------------------------- |
| 1    | M0                                                | A reproducible build and test baseline.                     |
| 2    | M1 with the Fishbowl rules                        | Rooms, receipts and scoring proven against a real database. |
| 3    | F0–F2                                             | A complete Fishbowl game, playtested on one replica.        |
| 4    | F3                                                | Recovery across two replicas and a load report.             |
| 5    | M1 with the Picture Quiz rules, then M2–M5 and F4 | Picture Quiz and game switching in the same room.           |

Step 3 may open to invited groups before F3 passes. Claim cross-replica recovery only after step 4. The table below describes the outcomes of the shared and Picture Quiz milestones.

| Milestone                            | Observable outcome                                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| **M0 — Reproducible baseline**       | A clean checkout builds with a cleared fixture and no private images. Implemented locally on 2026-12-25. |
| **M1 — Rules and transactions**      | Boundary-time tests and concurrent submissions produce a single explainable result.                      |
| **M2 — Playable room**               | A host, display and phones finish a game. A solo visitor completes five questions.                       |
| **M3 — Recovery across instances**   | A lost receipt and terminated replica leave a recoverable room and correct scores.                       |
| **M4 — Host studio**                 | A host publishes an original pack, revises it and demonstrates version isolation.                        |
| **M5 — Public release and evidence** | A public game, repeatable load report, failure trace and tested rollback are available.                  |

See [milestone acceptance tests](REALTIME_GAME_SPEC.md#7-delivery-milestones) and the [evaluation plan](REALTIME_GAME_SPEC.md#8-evaluation-plan). These are planned outcomes.

## 7. Product validation and longer-term roadmap

Invite three organizers with upcoming events to run sessions independently. Observe where they ask for help. Track time from room creation to first question, the fraction of joined players who answer the final question and whether the organizer runs another event. For the solo demo, measure completion and voluntary conversion to hosting separately.

| Hypothesis                               | Evidence to collect                                               | Follow-up decision                                           |
| ---------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------ |
| Custom photos motivate organizers        | Hosts successfully publish and reuse their own packs              | Evaluate a per-event custom pack service.                    |
| Progressive reveal creates a real choice | Answer distribution and accuracy by stage, player interviews      | Tune crop difficulty, duration and rewards.                  |
| Hosts return for recurring events        | Repeat sessions on distinct dates and requests for shared editing | Evaluate team workspaces, reusable themes and event history. |

Measure game selection, second-game starts in the same room and participant drop-off during game switches. Later experiments include audience polls and alternate reveal formats. Billing, public matchmaking and a creator marketplace require separate product validation.

## 8. Instructions to Codex

1. Read the project context and relevant specifications in `docs/` and inspect the working tree before implementing a milestone. Distinguish the existing prototype, proposed decisions and verified results.
2. Preserve local media and pending edits. Exercise public builds from a clean fixture and inspect generated assets for unintended content.
3. Keep scoring deterministic and server-authoritative. Validate commands and test both successful and interrupted paths.
4. Update these documents together when changing a rule, contract, release target or milestone. Record exact verification commands and observed results with the implementation.
5. Keep production data, live credentials and destructive failure injection out of routine tests. Use an isolated environment for load and recovery demonstrations.

**North-star goal** — An organizer can gather guests once, run different games and explain each result even after a connection drops.
