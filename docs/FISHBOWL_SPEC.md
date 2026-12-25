# Heureuse Heure — Fishbowl Game Specification

**Game ID** `fishbowl`\
**Version** 0.7, proposed rules for playtesting, 2026-12-25\
**Status** Rules and transactions (M1), joining (F0), team preparation (F1), live turns (F2) and recovery across two replicas (F3) implemented and tested locally. Nothing is deployed. First game to be released. The product direction includes a host and participants. The rules below are design proposals.

[Project context](PROJECT_CONTEXT.md) covers discovery and hosting. The [shared room contract](REALTIME_GAME_SPEC.md#platform-room-contract) defines identity, match switching, receipts and recovery.

## 1. Player experience

Choose Fishbowl from the game catalog for a group that can hear each other. Everyone contributes a place and an action on their phones. The server pairs submissions from different people to create surprise scenes. Teams alternate giving clues and guessing aloud. The host checks the two parts of each guess independently.

For example, one guest writes 「夜市」 and another writes 「練瑜伽」. The clue giver sees 「在夜市練瑜伽」. They describe the stalls and act out a yoga pose. Their teammates call out answers. The host credits the place first, then the action. The display reveals each part as the host accepts it.

## 2. Roles and screens

| Role | Sees | Can do |
|---|---|---|
| 關主 · Host | Setup, team roster, readiness, private answer during a turn, scoring history | Balance teams, start, credit a part, close a turn, correct a result and advance. |
| 參加者 · Participant | Own submissions during preparation, team, current performer, released clues and scores | Submit prompts, confirm readiness and guess aloud when their team plays. |
| 提示者 · Clue giver | Participant view plus the current secret scene during their own turn | Give clues and request a pass. The role rotates automatically. |
| 投影 · Display | Join information, teams, timer, released parts, results and next performer | Read-only audience view. |

Use a dedicated host in the first playtest. A projector is optional. The host's private screen guides adjudication. At the end of a turn every screen shows the answer and points together.

## 3. Proposed rules

- Start with two teams of at least two players each, plus a host. Suggest balanced teams, allow host edits and show who still needs to submit. Guests joining after the roster freezes can watch until the next match.
- The host sets the maximum number of place-and-action pairs each participant may submit. Default to five pairs, 45 seconds per turn and two turns per team. Participants may submit fewer pairs than the maximum. Let the host adjust these settings until the prompt pool locks, so that a shortage of prompts can be fixed with fewer turns or a higher maximum. The maximum cannot drop below a slot already used. The QR code carries only the join link, and the phone reads the current settings from the server. Show how many players will give clues and the estimated playing time.
- On roster lock, collect contributions privately. Trim input, reject blanks and duplicates within each category after normalization, allow edits until the host locks the pool and show completion counts publicly. Use plain text with a proposed 40-character limit per field.
- Generate one unique scene per scheduled turn plus one spare per team. Each scene combines two different contributors. Use each component once at most. Validate capacity before starting. With four players and one pair each, suggest one turn per team plus one spare each. Offer more submissions or fewer turns if capacity is insufficient. Persist the actual assignments and order.
- Alternate teams. Rotate through each team's players before repeating a clue giver. After the host advances from READY, the scheduled player presses 「準備好了」. The host starts the clock and the server releases the scene to the clue giver and host. The clue giver may speak or gesture and must avoid saying either hidden term.
- Award one point for each correctly identified part. A team that identifies both before halfway earns one additional point. Use the server's acceptance time for the second credit. At exactly halfway the team earns two points for a complete scene. At the deadline the turn closes.
- Before either part earns credit, a clue giver may use the team's one pass per match. Replace the scene with the reserved spare and keep the original deadline. Retire the skipped scene. A pass and a credit racing each other must resolve against the same scene revision.
- After both parts are credited, time expires or the host closes the turn, show the result. The host may correct individual credits before advancing. Recompute the score from the recorded timestamps. A newly granted credit during review earns base points only. Reinstating a credit that was revoked by mistake keeps its original acceptance time, and with it any bonus. Record the reason and show the adjustment to the room.
- After equal scheduled turns, show team totals and share first place on a tie. Let the host replay or select another game with the group.

## 4. State, commands and private data

```text
LOBBY -> COLLECTING -> READY -> TURN_READY -> ACTIVE -> REVIEW
                                   ^                     |
                                   └── more turns ───────┘
                                       final review -> FINISHED
```

Persist teams and rotation order, private contributions, frozen scene assignments, current turn, performer, deadline, pass usage, part credits, corrections and final totals. Save the rules version and schedule for replay. The room service supplies the v2 command envelope, authenticated actor, request ID and transaction boundary.

| Command | Authorized actor | Guard and effect |
|---|---|---|
| `fishbowl.configure` | Host | In LOBBY or COLLECTING, replace the settings. |
| `fishbowl.lockRoster` | Host | From LOBBY freeze both teams and their rotation order, then enter COLLECTING. |
| `fishbowl.submit` | Roster member | During collection, update the actor's own submission slot with a revision check. Reject a slot beyond the host's maximum. |
| `fishbowl.lockPool` | Host | Check that the submitted pairs cover every scheduled turn and spare. Commit the deck once and enter READY. |
| `fishbowl.advance` | Host | From READY or REVIEW create the next scheduled turn or finalize the match. |
| `fishbowl.substitute` | Host | In TURN_READY replace the clue giver with a teammate and clear readiness. |
| `fishbowl.ready` | Scheduled clue giver | Confirm readiness for this turn. |
| `fishbowl.start` | Host | Check readiness and atomically persist opening time, deadline and active scene. |
| `fishbowl.credit` | Host | Check turn, scene revision, part and deadline. Record each part once. |
| `fishbowl.pass` | Active clue giver | Check remaining pass, open turn, scene revision and zero credits. Consume the spare atomically. |
| `fishbowl.close` | Host or deadline worker | Finalize live input once and enter REVIEW. |
| `fishbowl.correct` | Host | In REVIEW apply a versioned adjustment and recompute totals. |

Host commands that change the phase, settings, performer or a correction carry the expected control version, which is checked before the phase. A credit, pass or close names its turn instead. Credits and passes also name the scene revision.

Keep hidden text and contributor IDs out of room broadcasts, public receipts, analytics and operator logs. A public update contains team, performer, deadline, released parts and confirmed points. Resolve private details through an authorized view of the current turn. A shared screen can render the public view throughout play. Expire private contributions and scene text with the match retention policy. Store only aggregate statistics for product analysis.

## 5. Failure and recovery scenarios

- **Clue giver reloads.** Restore the current scene and remaining time to the same authorized participant. Another phone joining with the same nickname receives its own identity. The clock continues during disconnection.
- **Clue giver unavailable.** Before opening, the host may rotate to an available teammate. During play, close the turn with existing credits and record the interruption. A substitute can take the next scheduled turn.
- **Host loses a receipt.** Reconnect on another replica and repeat the credit request with its original ID. Return the same receipt. A second tap with a fresh ID for that part adds zero points.
- **A pass races a credit.** If the pass commits first, the old scene revision becomes stale. If the credit commits first, the pass becomes ineligible. A pass retry spends one spare in total.
- **A deadline fires twice.** Reconcile against persisted time, match and turn IDs. Enter review once. A previous turn's timer cannot close a new turn.
- **A device misses a game change.** Restore the room's active match, discard prior private prompts and display the correct role. Verify that the former clue giver loses access to the prior private view.

## 6. Delivery and acceptance

| Milestone | Demonstration and evidence |
|---|---|
| F0 — Catalog and routing | Select Fishbowl, configure a room and join by both PIN and QR. Test direct join, unavailable game IDs and invalid settings. |
| F1 — Team preparation | One host and four participants complete collection. With one contribution pair each, play one turn per team and reserve two spares. Repeat with a higher maximum, reject a submission beyond it and accept a participant who submits fewer. Verify unique components, distinct authors and clear feedback for insufficient prompts. |
| F2 — Live turns | On one replica, finish a game using two teams, a pass, partial credit, a correction and a tie. Replay the turn records and reconcile totals. Test just before, on and after halfway and deadline boundaries. |
| F3 — Recovery and isolation | Reproduce every scenario in Section 5 across two replicas. Inspect projector, host, teammate and opponent payloads before and after a pass. Check private fields and stale requests. Run the [Fishbowl reconnect load test](REALTIME_GAME_SPEC.md#8-evaluation-plan). |
| F4 — Same-room game switch | After Picture Quiz is playable, finish Picture Quiz, switch to Fishbowl and return to Picture Quiz. Keep the PIN and membership, ask for readiness again, and verify separate scores and recaps. |

Record the time to first turn, incomplete submissions, pass frequency, disputed credits and how often a group chooses a second game. Measure Fishbowl workloads separately from synchronized Picture Quiz submissions.

**Release order** — M0 and the shared room work in M1 come first. Invited groups may playtest on one replica after F2. F3 is required before claiming recovery across replicas. A restart of the single replica must still restore the room from the database.

**F0 evidence** — Observed on 2026-12-25 on macOS with Chrome. Phones were emulated. No real phone has been tested.

```sh
pnpm db:up
pnpm test:db     # includes 12 tests against a running HTTP and Socket.IO server
pnpm test:e2e    # joining.spec.ts, in the installed Chrome
```

| Acceptance condition | Test |
|---|---|
| Configure a room | The host sets the quota before opening the room and changes the turn length in the lobby. Guests see the change without reloading. |
| Join by QR and PIN | One phone opens the link decoded from the code's pixels. Another types the PIN on the home page. |
| Unavailable games | An unknown ID and the unfinished Picture Quiz are refused by the server. The page explains an unknown ID. |
| Invalid settings | Refused by the form, by room creation and by the lobby command. |
| Interrupted requests | The answers to creating and joining were dropped once. Trying again found the same room and guest. |
| Reload and restart | Host and guest reload into the same room. In a manual run, a setting saved while the API restarted was applied once it was back. |

**F1 evidence** — Observed on 2026-12-25 with the same setup and commands. The browser journeys are in [preparation.spec.ts](../tests/e2e/preparation.spec.ts) and the database tests in [match.test.ts](../tests/api/match.test.ts).

| Acceptance condition | Test |
|---|---|
| One host and four participants complete collection | Four emulated phones join, the host rearranges the teams, everyone submits and all screens reach READY. |
| One pair each | Gives two scheduled turns and one spare per team. Playing those turns belongs to F2. |
| Higher maximum | The host raises it during collection. The phones offer another slot and keep unsent text. |
| Beyond the maximum, or fewer | The server refuses a fourth pair when the maximum is three, and accepts people who submit one or two. |
| Unique components, distinct authors | Checked on the scenes stored in PostgreSQL, and in the rules for every mix of zero to three pairs among five people. |
| Insufficient prompts | The host sees usable and needed scenes at all times, and how many turns the current prompts allow. The server refuses to lock too early. |
| Private contributions | Snapshots for the host and the other guests contain no prompt text during collection. |

Teams are suggested in join order. The host's changes stay on the host's device until the teams are locked. Locking teams and locking prompts cannot be undone.

**F2 evidence** — Observed on 2026-12-25 with the same setup and commands. The browser journeys are in [playing.spec.ts](../tests/e2e/playing.spec.ts).

| Acceptance condition | Test |
|---|---|
| A game with a pass, partial credit, a correction and a tie | Played in the browser by a host and four emulated phones, and again on the services with PostgreSQL. |
| Replay the records and reconcile totals | The stored state equals the one rebuilt from the event log. |
| Boundaries at halfway and at the deadline | Tested one millisecond before, on and after each boundary in the [rules](../tests/modules/fishbowl.test.ts). |
| Turn ends without the host | The server closes it at the deadline and every screen shows the result. A phone whose clock is one hour wrong counts down correctly. |
| Private scene | During a turn, snapshots of teammates and opponents contain no hidden part. |
| Another match | The same room starts a new match with the same teams and settings. Repeated requests start only one. |

This work found and fixed a defect from F0. When two rooms changed at the same moment, the server stopped sending updates to both and could not recover. [server.test.ts](../tests/api/server.test.ts) now covers it, and one failing room no longer holds up the others.

**F3 evidence** — Observed on 2026-12-25 on one Apple M3 computer, with two API processes, PostgreSQL 17 and Redis 7 in Docker. Every scenario of Section 5 runs against two separate processes in [recovery.test.ts](../tests/cluster/recovery.test.ts).

| Condition | Test |
|---|---|
| Host loses a receipt | One replica is killed after saving a credit and before answering. The other returns the original receipt for the same request, and rejects a second tap. |
| Worker dies after a broadcast | The other replica repeats the notification. The credit counts once. |
| A pass races a credit | 12 races with the two devices on different replicas. A repeated pass spends one spare. |
| A deadline fires twice | Both replicas see the turn overdue. The log contains one closing event. |
| Clue giver reloads or is absent | The same scene and deadline appear on the other replica. The host replaces an absent clue giver and ends an abandoned turn. |
| A device misses a game change | It receives only the new match and none of the earlier prompts. |
| Private payloads | Everything sent to the host, clue giver, teammate, opponents and two projectors is recorded before and after a pass. Only released parts reach the audience. |
| Redis is unreachable | Play continues by polling PostgreSQL, and returns to live updates afterwards. |
| In the browser | A host, four phones and a projector finish a turn while each server is killed in turn, see [failover.spec.ts](../tests/e2e/failover.spec.ts). |

Four deliberate faults were introduced in a disposable copy, such as ignoring Redis messages or treating a projector as a host. The tests caught all of them.

The [reconnect load test](../tests/load/reconnect.ts) uses 100 rooms with 10 devices each and kills one replica while hosts award points. Run it with `pnpm test:load`.

| Run | Devices that reconnected | Kill to usable snapshot, p50 / p95 / max | Credits lost or duplicated |
|---|---|---|---|
| 1 | 500 of 1,000 | 1,094 / 1,505 / 1,529 ms | 0 of 100 |
| 2 | 500 of 1,000 | 1,092 / 1,508 / 1,532 ms | 0 of 100 |
| 3 | 500 of 1,000 | 1,101 / 1,501 / 1,527 ms | 0 of 100 |

Most of that time is the client's randomized delay of 0.5 to 1.5 seconds before it reconnects. Without a failure, a credit took 5 ms at p50 and 11 ms at p95. Clients, load balancer, servers and databases shared one computer, so these figures say nothing about hosted machines, mobile networks or real phones. The process was killed, which closes its connections at once. A server that hangs or loses its network is noticed only after the heartbeat timeout of up to 45 seconds, and that case is untested.

The catalog offers Fishbowl from F2. A deployed website needs a running API before its room button works.

## 7. Playtest decisions

Validate the dedicated host role, team sizes, submission quota, timer, bonus and pass rules with real groups. Observe whether players recognize too many of their own contributions and how long off-turn teams wait. Decide whether future sessions need a playing host, text-based remote guessing or additional clue formats based on those observations.
