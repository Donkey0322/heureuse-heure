# Heureuse Heure — Project Context

**Repository** [`heureuse-heure`](https://github.com/Donkey0322/heureuse-heure)  
**Location** `docs/PROJECT_CONTEXT.md`  
**Project type** Browser-based picture quiz for live events  
**Status** Local slideshow prototype, with a proposed multiplayer release  
**Updated** 2026-12-18

> This file describes the product, current repository and intended direction. [Real-time game specification](REALTIME_GAME_SPEC.md) defines the proposed first release, including game rules, message contracts, failure cases and acceptance tests. Use the specification for implementation details. Resolve conflicts between the two documents when decisions change.

## 1. Product vision

**Heureuse Heure（痾呵痾呵）** lets an organizer turn familiar photos into a live guessing game. A host runs the room, a projector shows the clues and guests answer on their phones. A visitor opening the public site alone can try five questions immediately.

The first audience to test is organizers of Taiwanese campus events, company socials and community gatherings. Start with Traditional Chinese controls and content. A host should be able to prepare a session and run it without the developer in the room.

Example round — **「這是哪裡？」**

1. The first clue shows a small architectural detail. A player who recognizes it can commit now for up to 300 points.
2. The view widens. Players who waited now have more evidence and can earn 200 points.
3. The scene opens up for a final 100-point guess. Each player gets one answer across all three stages.
4. The host reveals the answer, sees where the crowd split and brings up the standings.

The project owner prioritizes **technical depth over delivery speed**. Demonstrate that a real audience can play through a service interruption and that an engineer can explain the resulting score from durable records. The proposed scoring values and thresholds are starting points for playtesting.

### Repository baseline

The following observations describe the working tree inspected on 2026-12-18. A fresh checkout may differ.

- [App.tsx](../src/App.tsx) shuffles local URLs, starts with a blank screen and advances by click or right arrow. It prints filename-derived hints for the current and next image. The browser owns the entire queue.
- The local loader at `src/assets/地標/index.ts` eagerly imports image URLs. The working tree has 729 matching files across 地標 (71), 卡通人物 (217), 明星 (218), 資管系 (130) and 運動選手 (93). Only 地標 is wired into the app. File counts say nothing about unique questions or publication rights.
- The five directories and `pnpm-lock.yaml` were untracked at inspection. The old image list and several older assets had pending deletions. Preserve the owner's work during migration. A clean build needs a small, redistributable fixture independent of these directories.
- [package.json](../package.json) describes a single React 18, TypeScript and Vite app. The prior local check passed type checking and lint. Production bundling failed on the terminal plugin's virtual console import. An isolated build omitting that plugin succeeded. See [Vite configuration](../vite.config.ts).
- Multiplayer services, a pack editor, persistence, automated game tests and a public environment are planned work. No capacity or recovery claim has been measured.

## 2. Two connected product workflows

### A. Host studio and content publishing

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
Host opens room -> projector shows QR and temporary PIN
                -> players join with nicknames
                -> rounds, reveal and standings
                -> final results and host recap

Public visitor -> five-question solo session -> results -> play again or host
```

The projector is a read-only audience view. The host can see controls and submission counts privately. A phone shows the player's own answer receipt. After a reconnect each screen gets a fresh view appropriate to its role. Solo play reuses the same published content rules and scoring engine.

**Demo success** means a host can create a question, play it with a live audience, recover an interrupted submission and show why the player received exactly one score. A separate repeatable load run supplies the evidence for scale.

## 3. Product commitments and proposed architecture

| Area | Decision status | Direction |
|---|---|---|
| Outcome | Owner goal | A playable online project with a substantial technical demonstration. |
| Interaction | Owner direction | Real-time social play and an adjustable host interface. Use an original visual design. |
| Web | Existing foundation | Keep React, TypeScript and Vite. Split host, display, player and solo views. |
| Game | Proposed | Progressive reveal with one irreversible four-choice answer per round. |
| Runtime | Proposed | Node.js and Socket.IO, with versioned commands and role-specific snapshots. |
| Consistency | Proposed | PostgreSQL transactions own timing decisions, submissions, scores and the outbox. |
| Cross-instance delivery | Proposed | Two application replicas in the demo environment and a Redis Streams adapter. |
| Authoring | Proposed | Private originals, derived clue images, explicit audience scope and immutable versions. |
| Verification | Proposed | Deterministic rule tests, real database races, multi-browser journeys, controlled failure and load runs. |

Hosting provider, identity provider, object store, framework for HTTP routes, package manager version and monitoring vendor remain open. Choose them against the release tests in the specification. Record any significant change to this baseline with its rationale.

## 4. Product behavior and data principles

- **The host controls pacing.** Choose the pack, number of questions and stage duration in the lobby. During the game the host can close a question early, void it or advance after the reveal. Make the scoring consequence visible before voiding.
- **Players can trust the receipt.** Show pending, accepted, rejected and reconnecting states. An accepted answer survives a reload. A lost receipt can be recovered. Award points by stage and explain the outcome after reveal.
- **Players see only released clues.** Keep originals, future images, filename hints and answer keys outside the public client bundle. Publish only the derivatives and metadata allowed for the current audience and phase.
- **The event has a history.** Pin the pack, rules, question order and choice order. Keep a private timeline of phase changes and outcomes. Use pseudonymous identifiers for engineering evidence.
- **Public and private packs have different audiences.** A host's private event photos stay scoped to that event's authorized audience. The public catalog and solo demo use explicitly cleared content.
- **Claims need evidence.** Keep intended capacity, measured behavior in a named environment and actual public usage distinct. A simulation can demonstrate throughput. Real hosts and phones establish usability.

## 5. Target repository shape

```text
heureuse-heure/
├── apps/
│   ├── web/                  React views and pack editor
│   └── server/               HTTP, Socket.IO, scheduling and outbox delivery
├── packages/
│   ├── game-core/            deterministic rules and scoring
│   └── contracts/            validated wire formats and public projections
├── tests/                    multi-client, failure and load scenarios
├── infra/                    reproducible runtime and release configuration
└── docs/
    ├── PROJECT_CONTEXT.md
    └── REALTIME_GAME_SPEC.md
```

This is a proposed TypeScript workspace. The current entry point is [src/main.tsx](../src/main.tsx). Move it when the workspace has a working build and a tested replacement for local image loading. Keep the public client dependency graph free of server-only answer data. Introduce directories as they gain runnable code.

## 6. First release roadmap

| Milestone | Observable outcome |
|---|---|
| **M0 — Reproducible baseline** | A clean checkout builds with a cleared fixture and no private images. |
| **M1 — Rules and transactions** | Boundary-time tests and concurrent submissions produce a single explainable result. |
| **M2 — Playable room** | A host, display and phones finish a game. A solo visitor completes five questions. |
| **M3 — Recovery across instances** | A lost receipt and terminated replica leave a recoverable room and correct scores. |
| **M4 — Host studio** | A host publishes an original pack, revises it and demonstrates version isolation. |
| **M5 — Public release and evidence** | A public game, repeatable load report, failure trace and tested rollback are available. |

See [milestone acceptance tests](REALTIME_GAME_SPEC.md#7-delivery-milestones) and the [evaluation plan](REALTIME_GAME_SPEC.md#8-evaluation-plan). These are planned outcomes.

## 7. Product validation and longer-term roadmap

Invite three organizers with upcoming events to run sessions independently. Observe where they ask for help. Track time from room creation to first question, the fraction of joined players who answer the final question and whether the organizer runs another event. For the solo demo, measure completion and voluntary conversion to hosting separately.

| Hypothesis | Evidence to collect | Follow-up decision |
|---|---|---|
| Custom photos motivate organizers | Hosts successfully publish and reuse their own packs | Evaluate a per-event custom pack service. |
| Progressive reveal creates a real choice | Answer distribution and accuracy by stage, player interviews | Tune crop difficulty, duration and rewards. |
| Hosts return for recurring events | Repeat sessions on distinct dates and requests for shared editing | Evaluate team workspaces, reusable themes and event history. |

Later experiments include team play, audience polls and alternate reveal formats. Billing, public matchmaking and a creator marketplace require separate product validation.

## 8. Instructions to Codex

1. Read both documents in `docs/` and inspect the working tree before implementing a milestone. Distinguish the existing prototype, proposed decisions and verified results.
2. Preserve local media and pending edits. Exercise public builds from a clean fixture and inspect generated assets for unintended content.
3. Keep scoring deterministic and server-authoritative. Validate commands and test both successful and interrupted paths.
4. Update these documents together when changing a rule, contract, release target or milestone. Record exact verification commands and observed results with the implementation.
5. Keep production data, live credentials and destructive failure injection out of routine tests. Use an isolated environment for load and recovery demonstrations.

**North-star goal** — An organizer can turn a photo into a memorable live round, and every player can trust the result even after a connection drops.
