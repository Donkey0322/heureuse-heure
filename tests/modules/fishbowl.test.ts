import { describe, expect, it } from "vitest";
import fixture from "../fixtures/fishbowl-prompts.json" with { type: "json" };
import { GameError } from "../../src/modules/games/error.ts";
import { fishbowl } from "../../src/modules/games/index.ts";
import { replay } from "../../src/modules/games/replay.ts";
import type { Actor, Context, MatchEvent } from "../../src/types/game.ts";
import { rank } from "../../src/modules/games/fishbowl/scoring.ts";
import { sceneCapacity, scenesNeeded, turnsAffordable } from "../../src/modules/games/fishbowl/capacity.ts";
import { buildScenes } from "../../src/modules/games/fishbowl/scenes.ts";
import type { State, Submission } from "../../src/modules/games/fishbowl/state.ts";

const host: Actor = { id: "host", role: "host" };
const player = (id: string): Actor => ({ id, role: "player" });
const players = ["p1", "p2", "p3", "p4"];
const teams = [
  ["p1", "p2"],
  ["p3", "p4"],
];

const TURN = 45_000;
const HALF = TURN / 2;
const T0 = 1_800_000_000_000;

/** Plays a match while recording the log that a server would keep. */
class Game {
  state: State;
  events: MatchEvent[] = [];
  now = T0;
  readonly settings;

  constructor(settings: object = { turnsPerTeam: 1 }) {
    this.settings = settings;
    this.state = fishbowl.init(fishbowl.parseSettings(settings));
  }

  run(actor: Actor, type: string, fields: object = {}) {
    const command = fishbowl.parseCommand({
      type: `fishbowl.${type}`,
      ...fields,
    });
    const context: Context = { now: this.now, seed: "seed", players };
    this.state = fishbowl.apply(this.state, actor, command, context);
    this.events.push({ kind: "command", actor, command, context });
    return this;
  }

  /** Runs a host command that is guarded by the control version. */
  host(type: string, fields: object = {}) {
    return this.run(host, type, {
      expectedVersion: this.state.version,
      ...fields,
    });
  }

  tick(now: number) {
    this.now = now;
    this.state = fishbowl.reconcile(this.state, now);
    this.events.push({ kind: "deadline", now });
    return this;
  }

  get turn() {
    return this.state.turns.at(-1)!;
  }

  collect() {
    this.host("lockRoster", { teams });
    for (const { contributorId, place, action } of fixture.submissions) {
      if (!players.includes(contributorId)) continue;
      this.run(player(contributorId), "submit", {
        slot: 0,
        expectedRevision: 0,
        place,
        action,
      });
    }
    return this;
  }

  open() {
    this.host("advance");
    this.run(player(this.turn.performerId), "ready", { turnId: this.turn.id });
    return this.host("start");
  }

  credit(part: "place" | "action", elapsed: number) {
    this.now = this.turn.openedAt! + elapsed;
    return this.run(host, "credit", {
      turnId: this.turn.id,
      sceneRevision: this.turn.sceneRevision,
      part,
    });
  }

  pass(actor = player(this.turn.performerId), revision?: number) {
    return this.run(actor, "pass", {
      turnId: this.turn.id,
      sceneRevision: revision ?? this.turn.sceneRevision,
    });
  }

  close() {
    return this.run(host, "close", { turnId: this.turn.id });
  }

  correct(part: "place" | "action", credited: boolean) {
    return this.host("correct", {
      turnId: this.turn.id,
      part,
      credited,
      reason: "誤判",
    });
  }

  scores() {
    return fishbowl.view(this.state, host).scores;
  }
}

const started = (settings?: object) =>
  new Game(settings).collect().host("lockPool").open();

function codeOf(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    if (error instanceof GameError) return error.code;
    throw error;
  }
  return "accepted";
}

describe("time boundaries", () => {
  it.each([
    [HALF - 1, 3],
    [HALF, 2],
    [HALF + 1, 2],
  ])("scores a scene completed at %i ms as %i points", (elapsed, points) => {
    const game = started().credit("place", 0).credit("action", elapsed);
    expect(game.state.phase).toBe("REVIEW");
    expect(game.scores()).toEqual([points, 0]);
  });

  it.each([
    [TURN - 1, "accepted", 1],
    [TURN, "TURN_CLOSED", 0],
    [TURN + 1, "TURN_CLOSED", 0],
  ])("answers a credit at %i ms with %s", (elapsed, code, points) => {
    const game = started();
    expect(codeOf(() => game.credit("place", elapsed))).toBe(code);
    expect(game.scores()).toEqual([points, 0]);
  });

  it("closes a turn at its deadline however late the timer runs", () => {
    const game = started();
    const { deadlineAt } = game.turn;
    expect(fishbowl.reconcile(game.state, deadlineAt! - 1)).toBe(game.state);
    game.tick(deadlineAt! + 60_000);
    expect(game.turn).toMatchObject({
      closedAt: deadlineAt,
      closeReason: "deadline",
    });
    expect(fishbowl.reconcile(game.state, deadlineAt! + 90_000)).toBe(
      game.state
    );
  });

  it("does not let an old deadline close the next turn", () => {
    const game = started();
    const oldDeadline = game.turn.deadlineAt!;
    game.now += 1000;
    game.close().open();
    expect(fishbowl.reconcile(game.state, oldDeadline)).toBe(game.state);
  });
});

describe("credits, passes and corrections", () => {
  it("counts each part once", () => {
    const game = started().credit("place", 10);
    expect(codeOf(() => game.credit("place", 20))).toBe("ALREADY_CREDITED");
    expect(game.scores()).toEqual([1, 0]);
  });

  it("replaces the scene on a pass and keeps the deadline", () => {
    const game = started();
    const { sceneId, deadlineAt } = game.turn;
    game.pass();
    expect(game.turn).toMatchObject({
      sceneRevision: 2,
      retiredSceneIds: [sceneId],
      deadlineAt,
    });
    expect(game.turn.sceneId).not.toBe(sceneId);
    expect(codeOf(() => game.pass())).toBe("PASS_UNAVAILABLE");
  });

  it("rejects a credit for the scene that was passed", () => {
    const game = started().pass();
    const stale = () =>
      game.run(host, "credit", {
        turnId: game.turn.id,
        sceneRevision: 1,
        part: "place",
      });
    expect(codeOf(stale)).toBe("STALE_SCENE");
  });

  it("rejects a pass once a part is credited", () => {
    const game = started().credit("place", 10);
    expect(codeOf(() => game.pass())).toBe("PASS_UNAVAILABLE");
  });

  it("gives base points only for a credit granted during review", () => {
    const game = started().credit("place", 10).close().correct("action", true);
    expect(game.scores()).toEqual([2, 0]);
  });

  it("restores the original time when a revoked credit is reinstated", () => {
    const game = started().credit("place", 10).credit("action", 20);
    expect(game.correct("place", false).scores()).toEqual([1, 0]);
    expect(game.correct("place", true).scores()).toEqual([3, 0]);
    expect(game.turn.corrections).toHaveLength(2);
  });
});

describe("collecting prompts", () => {
  const pair = (place: string, action: string, slot = 0) => ({
    slot,
    expectedRevision: 0,
    place,
    action,
  });

  it("enforces the host's maximum but accepts fewer pairs", () => {
    const game = new Game({ maxPairs: 2, turnsPerTeam: 1 }).collect();
    const p1 = player("p1");
    game.run(p1, "submit", pair("機場", "跳繩", 1));
    expect(codeOf(() => game.run(p1, "submit", pair("海邊", "游泳", 2)))).toBe(
      "QUOTA_EXCEEDED"
    );
    expect(game.host("lockPool").state.phase).toBe("READY");
  });

  it("rejects duplicates after normalization, and stale edits", () => {
    const game = new Game().host("lockRoster", { teams });
    game.run(player("p1"), "submit", pair("Night Market", "練瑜伽"));
    expect(
      codeOf(() =>
        game.run(player("p2"), "submit", pair(" ｎight  market", "跳舞"))
      )
    ).toBe("DUPLICATE_PROMPT");
    expect(
      codeOf(() => game.run(player("p1"), "submit", pair("公園", "跳舞")))
    ).toBe("STALE_REVISION");
  });

  it.each(["", "   ", "字".repeat(41), "a\nb"])("rejects %j", (place) => {
    const game = new Game().host("lockRoster", { teams });
    const submit = () => game.run(player("p1"), "submit", pair(place, "跳舞"));
    expect(codeOf(submit)).toBe("INVALID_COMMAND");
  });

  it("reports how many scenes are missing and lets the host adjust", () => {
    const game = new Game({ turnsPerTeam: 2 }).collect();
    let error: unknown;
    try {
      game.host("lockPool");
    } catch (caught) {
      error = caught;
    }
    expect(error).toMatchObject({
      code: "INSUFFICIENT_PROMPTS",
      details: { needed: 6, available: 4 },
    });
    const settings = { maxPairs: 1, turnSeconds: 45, turnsPerTeam: 1 };
    game.host("configure", { settings }).host("lockPool");
    expect(game.state.phase).toBe("READY");
  });
});

describe("scene assignment", () => {
  it("suggests the most turns that the scenes allow", () => {
    for (let scenes = 4; scenes < 40; scenes++) {
      const turns = turnsAffordable(scenes);
      expect(scenesNeeded(turns)).toBeLessThanOrEqual(scenes);
      expect(scenesNeeded(turns + 1)).toBeGreaterThan(scenes);
    }
    expect(turnsAffordable(0)).toBe(0);
  });

  /** Reference answer: maximum matching, found by augmenting paths. */
  function bestMatching(submissions: Submission[]): number {
    const matchOf = new Map<number, number>();
    const augment = (place: number, seen: Set<number>): boolean =>
      submissions.some((action, index) => {
        if (action.contributorId === submissions[place]!.contributorId) {
          return false;
        }
        if (seen.has(index)) return false;
        seen.add(index);
        const holder = matchOf.get(index);
        if (holder !== undefined && !augment(holder, seen)) return false;
        matchOf.set(index, place);
        return true;
      });
    return submissions.filter((_, place) => augment(place, new Set())).length;
  }

  it("fills its capacity with valid scenes for every mix of quotas", () => {
    for (let mix = 0; mix < 4 ** 5; mix++) {
      const quotas = [0, 1, 2, 3, 4].map(
        (person) => Math.floor(mix / 4 ** person) % 4
      );
      const submissions: Submission[] = quotas.flatMap((length, person) =>
        Array.from({ length }, (_, slot) => ({
          contributorId: `p${person}`,
          slot,
          revision: 1,
          place: `place ${person}-${slot}`,
          action: `action ${person}-${slot}`,
        }))
      );
      const capacity = sceneCapacity(quotas);
      expect(capacity).toBe(bestMatching(submissions));
      if (capacity === 0) continue;
      const scenes = buildScenes(submissions, capacity, `seed ${mix}`);
      expect(scenes).toHaveLength(capacity);
      expect(new Set(scenes.map((s) => s.place)).size).toBe(capacity);
      expect(new Set(scenes.map((s) => s.action)).size).toBe(capacity);
      expect(
        scenes.every((s) => s.placeContributorId !== s.actionContributorId)
      ).toBe(true);
    }
  });
});

describe("turn order, ties and permissions", () => {
  it("alternates teams, rotates performers and shares first place", () => {
    const game = new Game({ maxPairs: 2, turnsPerTeam: 2 }).collect();
    for (const [index, id] of players.entries()) {
      game.run(player(id), "submit", {
        slot: 1,
        expectedRevision: 0,
        place: `地點${index}`,
        action: `動作${index}`,
      });
    }
    game.host("lockPool");
    const performers: string[] = [];
    for (let turn = 0; turn < 4; turn++) {
      game.open().credit("place", 10).close();
      performers.push(game.turn.performerId);
    }
    game.host("advance");
    expect(performers).toEqual(["p1", "p3", "p2", "p4"]);
    expect(fishbowl.view(game.state, host)).toMatchObject({
      phase: "FINISHED",
      scores: [2, 2],
      ranks: [1, 1],
    });
    expect(rank([5, 5, 2])).toEqual([1, 1, 3]);
    expect(fishbowl.status(game.state).finished).toBe(true);
  });

  it("lets the host rotate to a teammate before the turn opens", () => {
    const game = new Game().collect().host("lockPool").host("advance");
    game.run(player("p1"), "ready", { turnId: game.turn.id });
    expect(
      codeOf(() => game.host("substitute", { performerId: "p3" }))
    ).toBe("INVALID_TEAMS");
    game.host("substitute", { performerId: "p2" });
    expect(codeOf(() => game.host("start"))).toBe("NOT_READY");
  });

  it.each([
    ["one member", [["p1"], ["p2", "p3"]]],
    ["a repeated member", [["p1", "p2"], ["p2", "p3"]]],
    ["a stranger", [["p1", "p2"], ["p3", "p9"]]],
  ])("rejects teams with %s", (_, invalid) => {
    expect(codeOf(() => new Game().host("lockRoster", { teams: invalid }))).toBe(
      "INVALID_TEAMS"
    );
  });

  it("rejects host commands from players and displays", () => {
    const game = started();
    const { version, turns } = game.state;
    const turnId = turns[0]!.id;
    const guarded = { expectedVersion: version };
    const commands: [string, object][] = [
      ["configure", { ...guarded, settings: {} }],
      ["lockRoster", { ...guarded, teams }],
      ["lockPool", guarded],
      ["advance", guarded],
      ["substitute", { ...guarded, performerId: "p2" }],
      ["start", guarded],
      ["credit", { turnId, sceneRevision: 1, part: "place" }],
      ["close", { turnId }],
      ["correct", { ...guarded, turnId, part: "place", credited: true, reason: "x" }],
    ];
    for (const [type, fields] of commands) {
      for (const actor of [player("p1"), { id: "d", role: "display" } as Actor]) {
        expect(codeOf(() => game.run(actor, type, fields)), type).toBe(
          "FORBIDDEN"
        );
      }
    }
    expect(codeOf(() => game.pass(player("p2")))).toBe("FORBIDDEN");
    expect(codeOf(() => game.pass(host))).toBe("FORBIDDEN");
  });

  it("rejects commands in the wrong phase or with an old version", () => {
    const game = started();
    for (const type of ["lockPool", "advance", "start"]) {
      expect(codeOf(() => game.host(type)), type).toBe("WRONG_PHASE");
    }
    game.close();
    expect(codeOf(() => game.host("advance", { expectedVersion: 1 }))).toBe(
      "STALE_VERSION"
    );
  });
});

describe("what each viewer receives", () => {
  const seenBy = (game: Game, actor: Actor) =>
    JSON.stringify(fishbowl.view(game.state, actor));
  const sceneOf = (game: Game, id = game.turn.sceneId) =>
    game.state.scenes.find((scene) => scene.id === id)!;
  const display: Actor = { id: "d", role: "display" };

  /** Someone who did not write this text, so their own prompts do not match. */
  const outsider = (contributorId: string, performerId: string) =>
    player(players.find((id) => id !== contributorId && id !== performerId)!);

  it("shows the scene to nobody before the clock starts", () => {
    const game = new Game().collect().host("lockPool").host("advance");
    expect(fishbowl.view(game.state, host).turns[0]!.scene).toEqual({});
    expect(
      fishbowl.view(game.state, player(game.turn.performerId)).turns[0]!.scene
    ).toEqual({});
    for (const scene of game.state.scenes) {
      expect(seenBy(game, host)).not.toContain(scene.place);
      expect(seenBy(game, display)).not.toContain(scene.action);
    }
  });

  it("shows a live scene to the host and performer only", () => {
    const game = started();
    const { place, action, placeContributorId } = sceneOf(game);
    const { performerId } = game.turn;
    const other = outsider(placeContributorId, performerId);
    for (const actor of [host, player(performerId)]) {
      expect(fishbowl.view(game.state, actor).turns[0]!.scene).toEqual({
        place,
        action,
      });
    }
    expect(seenBy(game, other)).not.toContain(place);
    expect(seenBy(game, display)).not.toContain(place);

    game.credit("place", 10);
    expect(fishbowl.view(game.state, display).turns[0]!.scene).toEqual({
      place,
    });
    game.close();
    expect(fishbowl.view(game.state, display).turns[0]!.scene).toEqual({
      place,
      action,
    });
  });

  it("never reveals a passed scene, unused prompts or contributors", () => {
    const game = started();
    const retired = sceneOf(game);
    game.pass().close();
    const spare = sceneOf(game, game.state.spares[1]!);
    for (const text of [retired.place, spare.place]) {
      expect(seenBy(game, display)).not.toContain(text);
      expect(seenBy(game, host)).not.toContain(text);
    }
    expect(seenBy(game, host)).not.toContain("ContributorId");
  });
});

describe("replay", () => {
  it("rebuilds the same state and scores from the log", () => {
    const game = started().pass().credit("action", 5000);
    game.tick(game.turn.deadlineAt! + 700).correct("place", true).open();
    game.credit("action", 100).credit("place", 200).host("advance");
    expect(game.scores()).toEqual([2, 3]);
    const stored = JSON.parse(JSON.stringify(game.events)) as MatchEvent[];
    expect(replay(fishbowl, game.settings, stored)).toEqual(game.state);
  });
});
