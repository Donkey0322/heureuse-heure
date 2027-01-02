# Heureuse Heure — Fishbowl Game Specification

**Game ID** `fishbowl`\
**Version** 1.0, rules version 5, 2027-01-01\
**Status** Implemented, playable on [Staging](https://staging.heureuse.donkeylee.com) and tested, including recovery across two local replicas. Rules chosen by the owner, except those marked as defaults in Section 7. Not yet played by real people.

[Project context](PROJECT_CONTEXT.md) covers discovery and hosting. The [shared room contract](REALTIME_GAME_SPEC.md#platform-room-contract) defines identity, match switching, receipts and recovery.

> Rules version 1, with places, actions and a judging host, was replaced on 2026-12-27. It is in the Git history up to `cb6d0c9`. Version 3 lets a clue giver skip again after guessing the name they owe. Version 4 leaves corrections of the score to the host. Version 5 lets whoever empties the bowl keep the time they have left.

## 1. Player experience

Everyone in the room secretly writes the names of famous people, fictional characters or other guests. All names go into one bowl. Two teams take turns: one person gives clues, and their team calls out answers for as long as the clock runs.

The same names are played three times:

1. **Describe it** — say anything, except the name itself.
2. **One word** — say one word only.
3. **Act it out** — no words and no sounds.

The website reminds everyone of the current round's rule. It cannot check it. The people in the room do.

## 2. Roles and screens

| Role                | Sees                                                                                                                                                                     | Can do                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| 關主 · Host         | QR code, teams, both scores, clock, round and who is next. No name before the game ends, except the guesses of the latest turn when they open the list to fix the score. | Set up the room, remove a player, start the game, replace an absent clue giver, decide which guesses count, play again, close the room. |
| 提示者 · Clue giver | One name at a time during their own turn                                                                                                                                 | Start the clock, count a guessed name, skip one at a time.                                                                              |
| 參加者 · Player     | A standby screen: teammates, scores, clock and who is playing                                                                                                            | Write names. Otherwise the phone can stay in a pocket.                                                                                  |

The host's page is meant for a computer connected to a TV, so it is large and safe for everyone to see. The game runs without the host, who only steps in to correct a score. A host who wants to play joins with their own phone, like everyone else.

## 3. Rules

- Two teams of at least two players. The page suggests balanced teams and the host can move people until the teams are locked. Until then the host can also remove someone, who can join again with the code. Guests who join later watch.
- Each person writes up to five names. The host can choose a maximum from 1 to 10, and a turn length from 15 to 180 seconds, 45 by default. Both can change until the game starts, but the maximum cannot drop below what someone already sent.
- A name has at most 40 characters. A name that is already in the bowl is refused, ignoring case, width and spacing. People can change their own names until the game starts.
- The game can start once there are at least as many names as players, whoever wrote them.
- Teams alternate, and the players of a team take turns, also from one round to the next. Only someone who empties the bowl with time left plays twice in a row.
- The clue giver starts the clock on their own phone. The names left in the bowl are drawn in a new random order for each turn.
- Each guessed name scores one point and shows the next one.
- The clue giver can owe one name at a time. A skip costs no points. After it, they can stay on the new name or go back to the skipped one, and change between those two. No third name appears until one of them is guessed. The skipped name stays within reach until it is guessed or the turn ends. Only guessing it allows the next skip. The last name cannot be skipped, and the phone says so in the place of the button.
- **When the time is up the name disappears from the clue giver's phone.** The phone does this by itself on the server's clock, even without a connection. The name returns to the bowl and nobody is told what it was.
- When the bowl is empty the round ends, the clock stops and all names return. The same clue giver goes on in the next round with the time they had left, once they start the clock again. With less than one second left, the other team starts the next round. If the host takes back a guess from that turn, the same person goes on in the round that reopened.
- After a turn, the host can decide that a guess does not count, for example after a mistaken tap or a broken rule, or restore it, until the next turn starts. Players cannot change the score. The list stays folded on the host's screen, because everyone can see it and a name in it may come back into play. The name returns to the bowl, which may reopen a round or a game that seemed over.
- The highest total after three rounds wins. Teams can tie. The names are shown to everyone at the end.

## 4. State, commands and private data

```text
LOBBY -> COLLECTING -> WAITING <-> ACTIVE
                          └── no names left in round 3 -> FINISHED
```

Persist the teams, submissions, the bowl, every turn with its queue and guesses, and the settings. The round, the next clue giver and all scores are derived from the turns, so they cannot disagree with them.

| Command               | From            | Guard and effect                                                                                      |
| --------------------- | --------------- | ----------------------------------------------------------------------------------------------------- |
| `fishbowl.configure`  | Host            | In LOBBY or COLLECTING, replace the settings.                                                         |
| `fishbowl.lockRoster` | Host            | From LOBBY, fix both teams and enter COLLECTING.                                                      |
| `fishbowl.submit`     | Team member     | In COLLECTING, write the actor's own slot with a revision check.                                      |
| `fishbowl.lockPool`   | Host            | Check that there are enough names, fill the bowl and enter WAITING.                                   |
| `fishbowl.substitute` | Host            | In WAITING, let a teammate take the next turn.                                                        |
| `fishbowl.start`      | Next clue giver | In WAITING, draw the names and start the clock, with the time left if the last turn emptied the bowl. |
| `fishbowl.guess`      | Clue giver      | Count the named prompt if it is the one on screen, then show the next.                                |
| `fishbowl.skip`       | Clue giver      | Set the named prompt aside and show the next. Refused while another skipped prompt is waiting.        |
| `fishbowl.switch`     | Clue giver      | After a skip, change between the skipped prompt and the one that replaced it.                         |
| `fishbowl.recount`    | Host            | Before the next turn, change whether a guess counts.                                                  |

Host commands and `start` carry the expected control version. `guess`, `skip` and `switch` name the turn and the prompt they were meant for, so a second tap cannot count the next name.

The server accepts input for one second after the deadline, for taps that were made in time and are still on their way. Phones stop at the deadline itself.

A name reaches three kinds of device only: its author's, the current clue giver's, and everyone's once the game has finished. Snapshots never say who wrote a name. Logs contain names, so they are deleted with the match.

A stored match can only be read by the rules version that wrote it. When a release changes the rules, rooms still using the old ones are closed and their guests are told so.

## 5. Failure and recovery scenarios

- **The clue giver reloads.** The same name and remaining time come back. The clock does not stop.
- **The clue giver loses their connection.** The name still disappears on time. A tap that was not saved in time does not count.
- **The clue giver is away.** Before the turn the host picks a teammate. During a turn the clock ends it, and names already guessed count.
- **An answer from the server is lost.** The phone repeats the request with its original ID, possibly on another replica, and receives the original receipt. The name counts once.
- **A skip races a guess.** Whichever is saved first wins, and the other is refused.
- **The clue giver taps Skip twice.** The way back to the skipped name takes the place of Skip, and stays disabled for its first second. The second tap does not undo the skip.
- **A deadline fires twice.** The turn ends once. An earlier turn cannot act on a later one.
- **A device misses a game change.** It receives the new match and none of the earlier names.

## 6. Delivery and acceptance

| Milestone                   | Status                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| F0 — Catalog and routing    | Done                                                                                                        |
| F1 — Team preparation       | Done                                                                                                        |
| F2 — Live turns             | Done                                                                                                        |
| F3 — Recovery and isolation | Done                                                                                                        |
| F4 — Same-room game switch  | After Picture Quiz is playable: switch between the two games with the same PIN, and verify separate scores. |

**Evidence** — Observed on 2026-12-27 on one Apple M3 computer with Chrome, PostgreSQL 17 and Redis 7 in Docker. Phones were emulated. No real phone has been tested.

```sh
pnpm db:up
pnpm test        # rules
pnpm test:db     # PostgreSQL, the running server, and two replicas
pnpm test:e2e    # a host and four phones in the installed Chrome
pnpm test:load   # kills one of two servers under 1,000 simulated devices
```

| Condition                        | Test                                                                                                                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Three rounds with the same names | Played in the browser with a skip, a mistake and a second match, see [playing.spec.ts](../tests/e2e/playing.spec.ts), and in the [rules](../tests/modules/fishbowl.test.ts). |
| The name disappears on time      | A clue giver's phone, one hour wrong and offline, hides the name at zero. It is not shown again after reconnecting.                                                          |
| Secrecy                          | Everything sent to the host, a projector, the teammate and the opponents during a turn is recorded. It contains only names that the recipient wrote.                         |
| Scores can be explained          | The state rebuilt from the log equals the stored one after every race and match.                                                                                             |
| Double taps                      | 25 races between two identical taps, and 25 between a skip and a guess with both orders observed.                                                                            |
| Time limit                       | Tested one millisecond before and at the end of the grace period, also for a tap waiting for the lock.                                                                       |
| Lost receipt                     | One replica is killed after saving a guess and before answering. The other returns the original receipt, see [recovery.test.ts](../tests/cluster/recovery.test.ts).          |
| Losing each server in turn       | A turn continues in the browser, see [failover.spec.ts](../tests/e2e/failover.spec.ts).                                                                                      |
| Redis is unreachable             | Play continues by polling PostgreSQL.                                                                                                                                        |
| Old rules                        | A room stored by an earlier rules version is closed and does not disturb the others.                                                                                         |

The tests above pass with rules version 5. The two checks below were made with version 2 and not repeated.

Five deliberate faults were introduced in a disposable copy, such as showing the name to the whole team or keeping it on screen after the deadline. The tests caught all of them.

The [reconnect load test](../tests/load/reconnect.ts) uses 100 rooms with 10 devices each and kills one replica while clue givers count names.

| Run | Devices that reconnected | Kill to usable snapshot, p50 / p95 / max | Guesses lost or duplicated |
| --- | ------------------------ | ---------------------------------------- | -------------------------- |
| 1   | 500 of 1,000             | 1,022 / 1,506 / 1,524 ms                 | 0 of 100                   |
| 2   | 500 of 1,000             | 1,072 / 1,494 / 1,519 ms                 | 0 of 100                   |
| 3   | 500 of 1,000             | 1,083 / 1,500 / 1,524 ms                 | 0 of 100                   |

Most of that time is the client's randomized delay of 0.5 to 1.5 seconds before it reconnects. Clients, load balancer, servers and databases shared one computer, so these figures say nothing about hosted machines, mobile networks or real phones. A server that hangs instead of dying is noticed only after the heartbeat timeout of up to 45 seconds, and that case is untested.

## 7. Playtest decisions

These defaults were not specified by the owner. Confirm them with real groups:

- Every name is worth one point in every round.
- The host judges mistakes and broken rules between turns, only for the latest turn. There is no way to add a name that was guessed but not tapped in time.
