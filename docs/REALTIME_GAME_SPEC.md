# Heureuse Heure — Picture Quiz and Shared Room Specification

**Repository** [`heureuse-heure`](https://github.com/Donkey0322/heureuse-heure)  
**Location** `docs/REALTIME_GAME_SPEC.md`  
**Version** 0.6, planning baseline, 2026-12-25\
**Status** Proposed design and acceptance criteria. M0 and the shared and Fishbowl parts of M1 implemented locally. The network service and the screens for a whole game are implemented for Fishbowl, see its [evidence](FISHBOWL_SPEC.md#6-delivery-and-acceptance). Fishbowl is released first, see the [release order](PROJECT_CONTEXT.md#6-first-release-roadmap).

> [Project context](PROJECT_CONTEXT.md) describes the product and current prototype. The platform contract below applies across games. Sections 1–12 describe Picture Quiz. [Fishbowl](FISHBOWL_SPEC.md) specifies the team game. The words “must” and “required” describe acceptance conditions for this design. All sample payloads, point values, capacity and latency targets are illustrative or provisional until tested.

## Platform room contract

A **room** owns the PIN, host, display grants, membership, join policy and expiry. A **match** is one playthrough of a selected game. A room can contain several finished matches and at most one active match. Keep each result until its retention deadline.

1. The catalog exposes a stable game ID, localized title, description, modes, player limits and settings schema. The server validates availability and configuration on creation. A PIN or QR link resolves the active game automatically.
2. Persist `Match(id, roomId, gameId, rulesVersion, settings, phase, version, startedAt, finishedAt)`. Move pack version and question order into the Picture Quiz match. Reference the match from rounds, scores, deadlines and events. Pin a roster per match and keep guest identity at room scope.
3. Each registered game validates settings and commands, computes transitions and scores from explicit inputs, exposes the next deadline and produces audience-specific views. Shared services authenticate, lock, persist receipts, dispatch updates and authorize resync. The server selects the game from the persisted match.
4. Include `matchId` on live commands, receipts, events and snapshots alongside room ID. The v1 examples below illustrate a single Picture Quiz match. Use the extended v2 envelope for multi-game rooms. Scope deduplication to actor, room, match and request. An authenticated retry of a committed command can recover its original receipt. Reject fresh commands for a prior match with `STALE_MATCH`. Store receipts for accepted commands only. A rejected request changed nothing and is evaluated again when retried.
5. After completion the host can end the room, replay or choose another game. A version-checked host action creates a fresh match in the lobby, clears readiness and requests participation again. Retain the room PIN, grants and nicknames. Refresh each role's view and discard cached private game data. A stale timer can affect only its originating match.
6. On resume fetch the current match ID before comparing versions. Replace the prior game view when the ID changes. Drop late events from previous matches. Ended rooms revoke the PIN and grants. A standalone rematch can still create a separate room.
7. Each device generates a random session token and stores it before asking to create or join a room. Repeating the request with that token returns the same room or guest, so a lost response cannot create a duplicate. The server stores only a hash of the token. The host manages a room at `/host/<PIN>`, and guests join at `/r/<PIN>`. The host address only names the room: it works in the browser that holds the token, because everyone can read the PIN.
8. Append every accepted command and applied deadline to a private log with its actor, authoritative time and random seed. Replaying the log through the pinned rules version must reproduce the stored state. Delete the log with the match, because it contains guest submissions.
9. Create and join rooms with `POST /api/rooms` and `POST /api/rooms/join`. `POST /api/rooms/find` tells beforehand whether a new guest could join, so nobody chooses a nickname for a room that does not exist. It reveals nothing else, and joining checks again. Start another match in a room with `POST /api/rooms/next-match`. The host ends a room for everyone with `POST /api/rooms/close`, and leaving the page changes nothing. Everything after that uses one Socket.IO connection, authenticated by the session token. It allows only the WebSocket transport, so a client may reconnect to any replica.
10. A committed change adds a notification that names only the room. The server then sends each connected device a complete snapshot projected for its role. Devices replace their view and never merge partial updates. Notifications travel through one Redis stream that every replica reads. A notification counts as sent only once Redis has stored it. Socket.IO's own Redis adapter is not used, because it hides failed writes.
    The newest notification of a room is its revision. Every five seconds, and every half second while Redis is unreachable, each replica compares revisions in PostgreSQL with what it last sent and repairs the difference. Without `REDIS_URL` a single replica needs no Redis.
11. Without an acknowledgement a client repeats the same command envelope until it learns the outcome.
12. Limit wrong PINs and new rooms per network address. Finding and joining a room share one limit. Successful attempts do not count, because guests at an event often share one address. Replicas share the counters through Redis, under hashed addresses. Without Redis each replica counts alone.
13. The host can add up to five projectors with `POST /api/rooms/display`. Each has its own token, sees only the public view and cannot send commands. Fishbowl does not need one, so the website has no projector page yet. Picture Quiz will add it.
14. A stored match is read only by the rules version that wrote it. A release that changes a game's rules closes the rooms that were still using the old ones, with `ROOM_EXPIRED`.

**Cross-game acceptance** — Finish Picture Quiz, start Fishbowl with the same PIN, then reconnect a phone that missed the switch. Verify the new lobby, retained identity, fresh scores and private prompt boundaries. Replay a stale quiz answer, duplicate switch and delayed deadline. Verify one new match, a stable prior recap and zero cross-game score changes.

## 1. Product goal

Deliver a browser game that a host can prepare, run and explain. A complete demonstration uses one host controller, a read-only projector, two or more real phones and a separate staging environment with two application replicas.

1. Create and preview a three-stage picture question. Publish it in a versioned pack.
2. Configure a room, display its QR code and PIN, and let guests join with a nickname.
3. Show progressively wider clues. Accept one of four choices from each player. Reward a correct early guess.
4. Interrupt a connection after the database commits an answer. Resume from another replica and show the original receipt.
5. Reveal the correct choice, explain the awarded points and display the final standings.
6. Inspect the event timeline and reconcile its totals against persisted answers.
7. Provide a public link where a visitor can complete a five-question solo game or host a room with cleared content.

**Release criterion** — A developer can reproduce the failure case and performance report. An organizer can run the game without developer tools.

## 2. Architecture decisions and responsibilities

| Component        | Proposed implementation                              | Owns                                                                                                  |
| ---------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Browser          | React, TypeScript and Vite                           | Host, display, player, solo and studio views, local countdown and receipt status.                     |
| Shared contracts | Versioned TypeScript schemas with runtime validation | Command, acknowledgement, error and role-specific response shapes.                                    |
| Rules engine     | Pure TypeScript functions with explicit time inputs  | Allowed transitions, stage lookup, scoring, ties and voided rounds.                                   |
| Application      | Two Node.js replicas serving HTTP and Socket.IO      | Authorization, command handlers, snapshot reads, deadline reconciliation and event delivery.          |
| Durable state    | PostgreSQL                                           | Pack versions, room state, deadlines, identities, answers, command receipts and transactional outbox. |
| Fan-out          | A Redis stream, read by every replica                | Tells replicas which rooms changed.                                                                   |
| Media            | Private object storage, local equivalent for tests   | Originals and generated derivatives, gated by audience and release phase.                             |
| Operations       | Structured logs, metrics and correlated traces       | Evidence across command arrival, commit, acknowledgement and client resync.                           |

The database decides game outcomes. Lost broadcasts can be repaired from a fresh snapshot. A single application process may run the scheduler and outbox worker locally. In staging both replicas must be able to assume those duties safely.

Technical references for implementation review include [Socket.IO delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/), [connection recovery](https://socket.io/docs/v4/connection-state-recovery/), the [Redis Streams adapter](https://socket.io/docs/v4/redis-streams-adapter/) and the [transactional outbox pattern](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html).

## 3. System boundary and data flow

```text
Host studio ── HTTP ──> pack validation ──> private images and stage derivatives
                              └─────────> immutable pack version in PostgreSQL

Host controller ─┐
Projector ───────┼── HTTPS / Socket.IO ──> load balancer ──> replica A or B
Player phones ───┤                                              │
Solo session ────┘                         authenticate, validate, apply rules
                                                               │
                                            PostgreSQL transaction
                                            state + receipt + outbox
                                                │             │
                                     direct acknowledgement   dispatch worker
                                                              │
                                                  Redis stream
                                                              │
                                            audience-safe notifications

Reconnect ──> authenticate ──> reconcile deadlines ──> role-specific snapshot
```

Use HTTP for durable resources such as drafts, uploads, session creation, room creation and snapshots. Use the socket for room commands and live updates. A signed-in creator controls the room. The display receives a separate read-only grant. A guest receives a room-scoped session after joining. The PIN locates an open room and the QR carries its join link. Neither grants host privileges.

The solo route creates a one-player session with automatic advancement using the same game rules. Public visitors need no other connected devices. Keep private packs out of this route.

## 4. Core data model

Identifiers are opaque and stable across reconnects. Persist instants in UTC and transmit epoch milliseconds. Each wire payload includes a schema version. Suggested records follow.

| Record           | Essential fields and constraints                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `Asset`          | Owner, source hash, private storage key, dimensions, usage record, audience clearance, derivative keys.                                    |
| `PackDraft`      | Owner, revision, title, ordered draft questions, last edit time. Use revision checks to detect concurrent edits.                           |
| `PackVersion`    | Immutable version ID, pack ID, revision, allowed audience, questions, publication time.                                                    |
| `Question`       | Version-scoped ID, prompt, four distinct choice IDs and labels, one correct ID, three crops and three rendered assets.                     |
| `Room`           | ID, active PIN, owner, pack version, settings, question order, current round, phase, control version, expiry.                              |
| `Participant`    | Room, player ID, nickname, session binding, join time, eligibility. Socket IDs are transient.                                              |
| `Round`          | ID, room, ordinal, question, frozen choice order, rules version, stage boundaries, effective close time, outcome. Unique room and ordinal. |
| `Answer`         | Round, player, choice, accepted timestamp, stage, receipt ID, potential points. Unique pair of round and player.                           |
| `CommandReceipt` | Actor, room, request ID, command fingerprint, committed outcome. Unique request per actor and room.                                        |
| `RoomEvent`      | Event ID, room, control version, type, timestamp, sanitized facts and correlation ID.                                                      |
| `Outbox`         | Event ID, audience, sequence or version, retry count, claim expiry and dispatch status. Created with the corresponding change.             |

### Invariants

1. Each room pins one pack version. Changes to drafts or later publications leave a live session reproducible.
2. One participant can hold at most one accepted answer in a round, across tabs, sockets, replicas and retries.
3. Only a revealed, valid round contributes points. Derive standings from eligible answers. A cached leaderboard must reconcile to that sum.
4. A control version increments on each phase or settings change. Submission counts and presence updates travel separately to avoid invalidating host commands on every answer.
5. Public projections exclude source keys, future clues, private grants, correctness and potential points until the relevant release phase. A player can read only their own receipt.
6. A match can finish once. A standalone rematch creates a new room ID and history. An in-room replay creates a new match ID under the existing room.

### Example wire exchange

A player sends `answer.submit`. The authenticated session supplies identity. The server supplies time and score.

```json
{
  "v": 1,
  "requestId": "req_71",
  "roomId": "rm_24",
  "roundId": "rd_03",
  "choiceId": "ch_b"
}
```

The direct acknowledgement after commit contains enough information to recover the UI without revealing correctness.

```json
{
  "v": 1,
  "requestId": "req_71",
  "status": "accepted",
  "receiptId": "rc_94",
  "roundId": "rd_03",
  "choiceId": "ch_b",
  "acceptedAtMs": 1800000006200,
  "stage": 2
}
```

For a round starting at `1800000000000` with five-second stages, this example arrives 6.2 seconds into play. A correct guess earns 200 points when revealed. The response to an identical retry returns the same receipt, even after close.

## 5. Game and service design

### 5.1 Authoring and publication

- Accept authorized JPEG and PNG uploads initially. Validate the decoded image, file size and pixel count. Strip metadata from derivatives and normalize orientation before preview.
- Store crop rectangles as normalized coordinates in the oriented image. Require three nonempty, in-bounds views. Each later view includes the previous one. Preview all stages at phone and projector sizes.
- Validate four nonempty, distinct choices, one correct choice, image clearance and render availability. Identify failed questions and preserve the draft when publication fails.
- Publish a new version only when all referenced derivatives are ready. Retrying a publication request returns its existing version. Reusing an older version creates a new draft linked to its source.
- Serve each clue as a separate rendered file with an opaque name. Authorize the room, audience and released stage before granting access. Keep private derivatives out of shared public caches. Hiding a full photo behind CSS would expose the answer.

### 5.2 Room lifecycle and controls

| State                           | Permitted action or trigger                                    | Result                                                                                                                          |
| ------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `LOBBY`                         | Join, change settings, lock entry, remove guest                | Roster and settings update. Existing guests may resume a locked room.                                                           |
| `LOBBY`                         | Host starts with at least one eligible player and a valid pack | Freeze order and rules, lock new entry, create first `PREPARING` round.                                                         |
| `PREPARING`                     | First clue ready for release                                   | Schedule a common opening, then enter `OPEN`. Keep the clue private until opening. On preparation timeout, offer retry or void. |
| `OPEN`                          | Stage boundary                                                 | Release the next clue. Keep the same round ID and prior answers.                                                                |
| `OPEN`                          | Deadline or host closes early                                  | Enter `CLOSED`, stop accepting new answers and retain receipts.                                                                 |
| `CLOSED`                        | Host reveals                                                   | Enter `REVEALED`, publish correct choice, aggregate distribution and personal points.                                           |
| `PREPARING`, `OPEN` or `CLOSED` | Host confirms void                                             | Enter `VOIDED`, preserve receipts, award zero and show the reason.                                                              |
| `REVEALED` or `VOIDED`          | Host advances                                                  | Show `STANDINGS`.                                                                                                               |
| `STANDINGS`                     | Host continues                                                 | Create the next round or enter `FINISHED` after the last round.                                                                 |
| Any nonterminal state           | Room expires or host confirms ending                           | Void an unresolved round, retain completed scores, enter `FINISHED`.                                                            |

Stage changes use the persisted schedule. A missed timer must catch up to the current instant without releasing future stages. A disconnected host can resume control after authentication. The clock keeps running and a closed room waits for the host or expiry. Solo sessions automate host transitions and allow the player to advance after feedback.

### 5.3 Time, fairness and scoring

Proposed defaults are five questions, five seconds per stage and 300 / 200 / 100 points. The host can choose a positive question count up to the available pack size and a stage length within the supported bounds. Freeze these settings on start.

| Elapsed authoritative time | Stage      | Correct                | Incorrect or absent |
| -------------------------- | ---------- | ---------------------- | ------------------- |
| 0 to under 5 seconds       | Detail     | 300                    | 0                   |
| 5 to under 10 seconds      | Wider view | 200                    | 0                   |
| 10 to under 15 seconds     | Full clue  | 100                    | 0                   |
| 15 seconds onward          | Closed     | Reject new submissions | No change           |

Use half-open intervals. For each new answer acquire a shared lock on the current round, then sample the database wall clock. Use that instant for eligibility and stage. A close or void takes an exclusive lock on the same row. Keep transactions short. Measure lock wait and its effect on late submissions. A delayed scheduler cannot extend the deadline.

Send a server time sample, phase, current stage and absolute boundaries. Estimate the client offset using the midpoint of a short round trip, resample after resume and render locally using a monotonic clock. An altered device clock cannot change a receipt. Record actual image display delay on phones to assess fairness. Tied totals share rank, e.g. 1, 1, 3. Stable display order within ties uses player ID.

### 5.4 Commands and recovery

| Operation         | Required inputs beyond session and room                                     | Success                                                                              |
| ----------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `room.join`       | PIN or join link, nickname, request ID                                      | Stable participant session and lobby snapshot.                                       |
| `host.configure`  | Request ID, expected control version, validated settings                    | Updated lobby state.                                                                 |
| `host.transition` | Request ID, expected control version, action, current round ID when present | Committed transition and new control version.                                        |
| `answer.submit`   | Request ID, round ID, choice ID                                             | Private answer receipt.                                                              |
| `room.sync`       | Session and last observed version if known                                  | Current role-scoped snapshot including the player's accepted choice when applicable. |

**Submission procedure**

1. Authenticate the session, verify membership, validate the schema and locate any existing receipt for this request. Reject reuse of an ID with different inputs as `REQUEST_CONFLICT`.
2. For a new command, validate round, eligibility, phase, deadline and choice inside the transaction. Resolve concurrent retries through unique constraints. An identical retry returns the first outcome. A new request for an already answered round returns `ALREADY_ANSWERED` with the player's existing receipt.
3. Commit the answer, receipt and pending update atomically. Acknowledge only after commit. On an uncertain outcome the phone displays 「確認中」 and resends the original ID with bounded backoff or requests a snapshot.
4. Return explicit errors such as `FORBIDDEN`, `STALE_VERSION`, `ROUND_CLOSED`, `INVALID_CHOICE` and `ROOM_EXPIRED`. A stale client resyncs before offering another action. Reject invalid or late answers without changing the score.

**Reconnection procedure** — Reauthenticate, subscribe to authorized updates, buffer events while reading the snapshot, apply newer versions and resync on gaps. Refresh presence and answer counts from authoritative data after reconnect. An older message cannot move a client backwards. For a retry concerning an earlier round, return the original receipt for that specific request. A session revoked during disconnection must fail authorization.

### 5.5 Multiple replicas and delivery

- A host command atomically checks its expected version and legal origin phase. A competing scheduler or second host tab observing a stale version reloads the state. A unique round ordinal prevents double advancement.
- Persist the next due instant. Workers claim due work with bounded leases or transactional row locks. Recheck the phase and deadline before acting. Sweep overdue rooms on startup and periodically.
- Dispatch committed outbox entries to the appropriate audience. Retry transient failures, reclaim abandoned work and tolerate duplicate delivery via event IDs and control versions. Track the oldest pending entry.
- Broadcast compact aggregate counts at a bounded cadence. Use private acknowledgements for individual submissions. A shared room broadcast cannot carry private player payloads.
- If Redis is unavailable, continue database-backed decisions where possible, expose degraded sync in the health check and poll the database for changes. If PostgreSQL is unavailable, show an uncertain or unavailable state and withhold success acknowledgements. Reconcile before resuming.
- Exercise the chosen load balancer with the actual Socket.IO transport configuration. Test reconnecting to a different replica and any session affinity required by enabled transports.

### 5.6 Views and accessibility

| View    | Primary interaction                                                                | Essential failure state                                             |
| ------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Host    | Select pack and pace, see roster and answer count, close, reveal, void and advance | Disable stale actions and resync after takeover or reconnect.       |
| Display | Show join link, PIN, stage, countdown, reveal and standings at a distance          | Show a clear reconnecting state and recover the correct phase.      |
| Player  | Join from QR or PIN, tap one large labeled option, inspect receipt and result      | Keep a pending answer distinct from a confirmed one across refresh. |
| Studio  | Save, preview, revise and publish                                                  | Preserve draft edits and identify invalid questions.                |
| Solo    | Start from the public homepage, complete five questions and replay                 | Recover the same session after refresh or explain expiry.           |

Use English labels by default, with Traditional Chinese as a planned option. Provide keyboard support, visible focus, text alongside colors and reduced-motion behavior. Avoid leaking answers in accessible labels, filenames or public telemetry. Provide a non-spoiling clue description where available. Test a narrow phone, a laptop and a 16:9 projected display.

### 5.7 Recap and diagnostics

The host recap shows player count, per-stage responses, per-choice distribution after reveal, voided rounds and final standings. A separate operator view links sanitized request IDs to commit time, replica, retry, reconnect and snapshot version. Show how receipt `rc_94` contributes once to the final total. Keep raw session credentials and unreleased content out of both views.

## 6. Repository layout

See the [repository shape](PROJECT_CONTEXT.md#5-repository-shape). Recovery, browser and load tests get their own directories under `tests/` when they exist. Keep the rules independent of timers, sockets and storage. Keep the public projection schemas independent of authoring secrets.

## 7. Delivery milestones

### M0 — Reproducible baseline

**Build** a pinned toolchain, clean install, working production bundle, type checks, lint and test runner. Scope terminal logging to development. Remove the release dependency on local images. Add a cleared fixture of five Fishbowl submissions. The five-question picture fixture moves to M2, where Picture Quiz first needs it.

**Acceptance** — In a clean checkout, install from the lockfile, run checks and serve the production build. Verify the bundle contains no private collection, answer key or filename hints. Record exact commands in the repository.

**Evidence** — Observed on 2026-12-25 on macOS with Node.js 22.24.0 and pnpm 11.1.2, in a copy of the working tree without `node_modules` or `dist`. The changes were not yet committed.

```sh
pnpm install --frozen-lockfile
pnpm check      # layout, type check, lint, tests, production build, bundle check
pnpm preview    # serve the production build
```

- All steps passed, with four tests in two files. The served landing page rendered at 1280 and 500 pixels wide.
- The bundle check compares file names and text in `dist` with the names of all 729 local photos and the fixture prompts. It passed on the real build. It failed as intended on a build with the slideshow's development guard removed.
- Before the change, a clean clone passed type checks and lint and failed `vite build` on the terminal plugin.
- Deployment was not part of this milestone. See [Deployment](DEPLOYMENT.md).

### M1 — Rules and transactions

**Build** the deterministic engine, schema validation, migrations and transactional command handlers. Start with the shared room and match records and the Fishbowl rules. Add the Picture Quiz rules when that game begins. Use a controllable clock in rule tests and a real database for races.

**Acceptance** — Check each stage boundary at minus one millisecond, exactly on it and plus one millisecond. Race duplicate answers, conflicting choices, host close and scheduler close. Recompute final scores from records. Test ties, voids and invalid role transitions.

**Evidence for the shared and Fishbowl parts** — Observed on 2026-12-25 on macOS with Node.js 22.24.0 and PostgreSQL 17 in Docker, with version 1 of the Fishbowl rules. The [Fishbowl evidence](FISHBOWL_SPEC.md#6-delivery-and-acceptance) covers the current rules. The Picture Quiz rules are not started.

```sh
pnpm db:up      # local PostgreSQL on port 54329
pnpm test       # rules, 33 tests, plus the web tests
pnpm test:db    # transactions against PostgreSQL, 20 tests
```

| Acceptance condition               | Test                                                                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Stage boundaries                   | Halfway and deadline at minus one millisecond, exactly and plus one.                                                         |
| Duplicate and conflicting input    | Eight copies of one request, 25 races between two host tabs, 25 races between a pass and a credit with both orders observed. |
| Host close against scheduler close | Ten overdue turns closed by the host and four workers together. Each closed once.                                            |
| Lost acknowledgement               | The same request through a second connection pool, after the turn had ended, returns the original receipt.                   |
| Interrupted save                   | A database error injected before commit leaves the state, log and outbox unchanged.                                          |
| Recomputed scores                  | The log is replayed after each race and equals the stored state.                                                             |
| Ties and invalid roles             | Shared ranks, and every host command attempted by a player and a display.                                                    |

Eighteen deliberate faults were introduced one at a time in a disposable copy, such as removing the row lock, reading the clock before the lock or leaking a scene to other players. The tests caught all of them.

A command takes nine database round trips, six of them while it holds the match lock. No load has been measured. Killing a server process is covered by the [F3 evidence](FISHBOWL_SPEC.md#6-delivery-and-acceptance).

### M2 — Playable room

**Build** the controller, projector, guest and solo journeys over one running server with the fixture pack.

**Acceptance** — Complete a room with two phones and a projector. Reload the host during a question. Verify receipts stay private, expired joins fail, and future clues and answers are absent from player traffic. Complete a public-style solo run without a second device.

### M3 — Recovery across instances

**Build** two replicas, shared storage, outbox processing, deadline recovery, role-scoped synchronization and correlated diagnostics.

**Acceptance** — Terminate a replica after commit and before acknowledgement, then reconnect through the other replica. Recover the same receipt and one score. Repeat with a worker crash after broadcast, missed deadline, Redis interruption and host double-click. Check that no room stalls permanently or advances twice.

### M4 — Host studio

**Build** authenticated authoring, private storage, crop previews, versioned publishing and a host recap.

**Acceptance** — Publish version A, start a room, edit and publish B. Verify the live room uses A and a fresh room can use B. Reload an unfinished draft, retry a failed render, reject an unauthorized asset request and verify private packs are absent from solo selection.

### M5 — Public release and evidence

**Build** a repeatable deployment, health checks, monitoring, rollback procedure, isolated load harness and public landing page.

**Acceptance** — Run the evaluation below, restore from a backup in isolation, rehearse rollback with compatible migrations and smoke-test the public URL from a phone on a separate network. Record the deployed revision, instructions, measured results and remaining limits.

## 8. Evaluation plan

All thresholds below are **proposed engineering targets**. Attach the revision, region, machine sizes, transport, dataset, workload seed, sample count and date to every report.

| Scenario               | Method                                                                                                                                      | Initial acceptance target                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Correctness            | Compare a seeded reference simulation to committed answers, receipts and standings                                                          | Zero duplicate scores, lost acknowledged answers or unexplained score differences.                                                            |
| Fishbowl reconnect     | Two replicas, 100 rooms × 10 simulated clients with turns in progress. Terminate one replica, so that about 500 clients reconnect together. | Zero lost or duplicate guesses. Aim for p95 ≤ 5 seconds from termination to a usable snapshot. Report failures and maximum.                   |
| Picture Quiz peak load | Two replicas, 20 rooms × 50 simulated players, five synchronized rounds. Send 80% of first attempts in the final two seconds.               | Measure p50/p95/p99 from send to receipt. Aim for p95 ≤ 300 ms on a same-region run. Report timeouts, retries and late rejections separately. |
| Recovery               | Repeat post-commit interruption 30 times and measure from restored connectivity to a usable snapshot                                        | Same receipt every time, p95 recovery ≤ 5 seconds. Report failures and maximum.                                                               |
| Stage fairness         | Record server boundary to visible clue on representative phones and compare across devices                                                  | Report p50/p95 skew, image failures and stage-specific rejection rates. Tune before setting a public target.                                  |
| Isolation              | Request another room's state, another player's receipt, restricted actions and future assets in integration tests                           | Zero unauthorized reads or writes in the test matrix.                                                                                         |
| Hosting                | Observe three organizers preparing and running separate events                                                                              | Record setup time, completion, assistance requested and repeat usage.                                                                         |

Run a warm-up, at least three measured runs and a separate fault run. Report attempted, accepted, rejected, unconfirmed and retried submissions with clear denominators. Include an on-time control workload to separate late arrivals from transport failures. Compare server-side commit latency with client round-trip latency. Simulated socket clients and real-device rendering tests measure different parts of the experience.

### Demonstration script

1. Show one question in the studio, publish it and start a staged room with two phones.
2. Submit from phone A during stage two. Use a test-only barrier to terminate its replica immediately after commit and before the acknowledgement.
3. Let phone B continue. Resume A through the surviving replica, retry with the same request ID and display its receipt.
4. Reveal the answer and inspect the leaderboard, event timeline and single accepted answer. Show the separate load report with its environment and date.
5. Open the public solo link so viewers can try a complete game independently.

## 9. Operational guardrails

- Keep private originals, credentials and production datasets out of source control, logs and public bundles. Record content source, usage scope and withdrawal status. A withdrawn asset must stop serving even for a pinned version. Void affected rounds with an explanation.
- Authenticate host actions and authorize every room, media and snapshot request. Rate-limit room creation, PIN guesses, uploads and answer retries. Support room locking, guest removal and session expiry.
- Set upload quotas, image dimensions, room limits and data retention before public launch. Define expiry and deletion for private photos, nicknames, receipts and telemetry.
- Monitor active connections, command latency, rejection reasons, database lock waits, overdue transitions, pending outbox age, recovery time and media errors. Avoid high-cardinality identifiers in metric labels.
- Separate staging and production identities, storage and traffic. Compile fault controls out of public builds. Run disruptive tests only against the isolated environment.
- Roll out backward-compatible schema changes before dependent code. Drain old instances, verify readiness, exercise reconnects and retain a tested rollback path.

## 10. Outside the first release

- Public matchmaking, chat, player social profiles and creator marketplace.
- Payments, subscriptions, enterprise tenancy and branded event packages.
- Free-text grading, AI-generated questions and automated content clearance.
- Team tournaments, native mobile apps, multi-region active-active operation and tournament-grade timing guarantees.

## 11. Open decisions and validation items

1. **Gameplay** — Compare reveal durations and rewards with real players. Check whether early guesses feel worthwhile and wrong answers leave too much idle time.
2. **Content** — Identify the first five cleared questions, decide how withdrawal is handled for historical recaps and review clue accessibility.
3. **Identity and privacy** — Select host login, guest session lifetime, retention periods and recovery behavior across devices.
4. **Deployment** — Confirm the [proposed hosting](PROJECT_CONTEXT.md#hosting-and-cost), transport policy and database sizing with measured behavior. Choose object storage and observability.
5. **Limits** — Validate maximum guests, PIN lifetime, upload bounds and per-host room limits. The synthetic workload establishes a test scenario only.
6. **Fairness** — Examine how row-lock delay and network jitter affect stage boundaries. Document the authoritative cutoff in the player rules and revise it if the measurements warrant a change.

## 12. Instructions to Codex

1. Read [project context](PROJECT_CONTEXT.md) and this specification. Inspect the repository and identify the last milestone supported by runnable evidence.
2. Treat architecture and thresholds as proposals until adopted. Document changes to rules, privacy boundaries, dependencies and acceptance tests in both files where applicable.
3. Work through M0–M5 with executable checks. Preserve pending user edits and local collections. Never depend on personal images in a clean checkout.
4. Keep a deterministic fixture, server-side authorization tests, concurrent database tests and a reproducible lost-acknowledgement scenario. Report actual commands, environment and results.
5. Verify the production artifact, real phones and public route separately. Label simulated results accurately and keep fault injection isolated.

**Definition of success** — A host publishes a playable picture pack, guests join and finish a live session, a committed answer survives a replica failure with one score, and a visitor can play from the public URL. The release includes reproducible evidence for each claim.
