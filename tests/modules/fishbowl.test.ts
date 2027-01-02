import { describe, expect, it } from "vitest";

import type { State } from "@/modules/games/fishbowl/state.ts";
import type { Actor, Context, MatchEvent } from "@/types/game.ts";

import { GameError } from "@/modules/games/error.ts";
import { GRACE_MS } from "@/modules/games/fishbowl/limits.ts";
import { shownPrompts } from "@/modules/games/fishbowl/progress.ts";
import { rank } from "@/modules/games/fishbowl/scoring.ts";
import { fishbowl } from "@/modules/games/index.ts";
import { replay } from "@/modules/games/replay.ts";

import fixture from "../fixtures/fishbowl-prompts.json" with { type: "json" };

const host: Actor = { id: "host", role: "host" };
const player = (id: string): Actor => ({ id, role: "player" });
const players = ["p1", "p2", "p3", "p4"];
const teams = [
  ["p1", "p2"],
  ["p3", "p4"],
];
const names = fixture.submissions.slice(0, 4).map(({ text }) => text);

const TURN = 45_000;
const T0 = 1_800_000_000_000;

/** Plays a match while recording the log that a server would keep. */
class Game {
  state: State;
  events: MatchEvent[] = [];
  now = T0;
  seed = "seed";
  readonly settings;

  constructor(settings: object = {}) {
    this.settings = settings;
    this.state = fishbowl.init(fishbowl.parseSettings(settings));
  }

  run(actor: Actor, type: string, fields: object = {}) {
    const command = fishbowl.parseCommand({
      type: `fishbowl.${type}`,
      ...fields,
    });
    const context: Context = { now: this.now, seed: this.seed, players };
    this.state = fishbowl.apply(this.state, actor, command, context);
    this.events.push({ kind: "command", actor, command, context });
    return this;
  }

  /** Runs a command that is guarded by the control version. */
  guarded(actor: Actor, type: string, fields: object = {}) {
    return this.run(actor, type, {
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

  view(actor = host) {
    return fishbowl.view(this.state, actor);
  }

  submit(id: string, slot: number, text: string, expectedRevision = 0) {
    return this.run(player(id), "submit", { slot, expectedRevision, text });
  }

  collect() {
    this.guarded(host, "lockRoster", { teams });
    players.forEach((id, index) => this.submit(id, 0, names[index]!));
    return this;
  }

  /** The next clue giver starts the clock. */
  open() {
    return this.guarded(player(this.view().next!.performerId), "start");
  }

  /** The clue giver acts on the name they see. */
  act(
    type: "guess" | "skip" | "switch",
    promptId = shownPrompts(this.turn).shown!
  ) {
    return this.run(player(this.turn.performerId), type, {
      turnId: this.turn.id,
      promptId,
    });
  }

  recount(promptId: string, counted = false) {
    return this.run(host, "recount", {
      turnId: this.turn.id,
      promptId,
      counted,
    });
  }

  timeOut() {
    return this.tick(this.turn.deadlineAt + GRACE_MS);
  }

  /** Plays a turn: this many guesses in the last moment, and the time is up. */
  play(guesses: number) {
    this.open();
    this.now = this.turn.deadlineAt;
    for (let i = 0; i < guesses; i++) this.act("guess");
    if (this.state.phase === "ACTIVE") this.timeOut();
    return this;
  }
}

const ready = (settings?: object) =>
  new Game(settings).collect().guarded(host, "lockPool");

function codeOf(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    if (error instanceof GameError) return error.code;
    throw error;
  }
  return "accepted";
}

describe("setting up", () => {
  it("defaults to five names per person", () => {
    expect(new Game().state.settings).toEqual({
      maxPrompts: 5,
      turnSeconds: 45,
    });
  });

  it.each([
    ["a team of one", [["p1"], ["p2", "p3"]]],
    [
      "the same player twice",
      [
        ["p1", "p2"],
        ["p2", "p3"],
      ],
    ],
    [
      "someone who is not in the room",
      [
        ["p1", "p2"],
        ["p3", "p9"],
      ],
    ],
  ])("rejects teams with %s", (_, wrong) => {
    const game = new Game();
    expect(
      codeOf(() => game.guarded(host, "lockRoster", { teams: wrong }))
    ).toBe("INVALID_TEAMS");
  });

  it("only lets the host set up the room", () => {
    const game = new Game().collect();
    const guest = player("p1");
    expect(codeOf(() => game.guarded(guest, "lockPool"))).toBe("FORBIDDEN");
    expect(
      codeOf(() => game.guarded(guest, "configure", { settings: {} }))
    ).toBe("FORBIDDEN");
  });

  it("rejects a control sent from an outdated screen", () => {
    const game = new Game().collect();
    expect(
      codeOf(() => game.run(host, "lockPool", { expectedVersion: 1 }))
    ).toBe("STALE_VERSION");
  });
});

describe("collecting names", () => {
  const collecting = (settings?: object) =>
    new Game(settings).guarded(host, "lockRoster", { teams });

  it("rejects a name that someone else already wrote", () => {
    const game = collecting().submit("p1", 0, "Peter  Pan");
    expect(codeOf(() => game.submit("p2", 0, " ｐeter pan"))).toBe(
      "DUPLICATE_PROMPT"
    );
    // Rewriting your own name is no duplicate.
    game.submit("p1", 0, "peter pan", 1);
    expect(game.view(player("p1")).ownSubmissions).toEqual([
      { slot: 0, revision: 2, text: "peter pan" },
    ]);
  });

  it("keeps one space where someone typed several", () => {
    const game = collecting().submit("p1", 0, "  Harry \u3000 Potter ");
    expect(game.view(player("p1")).ownSubmissions[0]!.text).toBe(
      "Harry Potter"
    );
  });

  it("rejects a change based on an outdated text", () => {
    const game = collecting().submit("p1", 0, "a");
    expect(codeOf(() => game.submit("p1", 0, "b"))).toBe("STALE_REVISION");
  });

  it.each([
    ["nothing", "   "],
    ["41 characters", "字".repeat(41)],
    ["a line break", "a\nb"],
  ])("rejects %s", (_, text) => {
    expect(codeOf(() => collecting().submit("p1", 0, text))).toBe(
      "INVALID_COMMAND"
    );
  });

  it("accepts up to the maximum, which cannot drop below what was sent", () => {
    const game = collecting({ maxPrompts: 2 })
      .submit("p1", 0, "a")
      .submit("p1", 1, "b");
    expect(codeOf(() => game.submit("p1", 2, "c"))).toBe("QUOTA_EXCEEDED");
    const settings = { maxPrompts: 1 };
    expect(codeOf(() => game.guarded(host, "configure", { settings }))).toBe(
      "INVALID_SETTINGS"
    );
  });

  it("needs as many names as players, whoever wrote them", () => {
    const game = collecting();
    ["a", "b", "c"].forEach((text, slot) => game.submit("p1", slot, text));
    expect(codeOf(() => game.guarded(host, "lockPool"))).toBe(
      "INSUFFICIENT_PROMPTS"
    );
    game.submit("p2", 0, "d").guarded(host, "lockPool");
    expect(game.view()).toMatchObject({
      phase: "WAITING",
      prompts: { total: 4, left: 4 },
    });
  });

  it("accepts nobody outside the teams", () => {
    expect(codeOf(() => collecting().submit("p5", 0, "a"))).toBe("FORBIDDEN");
  });
});

describe("a turn", () => {
  it("is started by the next clue giver only", () => {
    const game = ready();
    for (const actor of [host, player("p2"), player("p3")]) {
      expect(codeOf(() => game.guarded(actor, "start"))).toBe("FORBIDDEN");
    }
    game.open();
    expect(game.turn).toMatchObject({
      performerId: "p1",
      team: 0,
      round: 0,
      deadlineAt: T0 + TURN,
    });
  });

  it("scores one point per name and shows the next at once", () => {
    const game = ready().open();
    const [first, second] = game.turn.queue;
    game.act("guess");
    expect(game.view(player("p1")).secret!.prompt!.id).toBe(second);
    game.act("guess");
    expect(game.view().scores).toEqual([2, 0]);
    // A second tap meant for the first name does not count the next one.
    expect(codeOf(() => game.act("guess", first))).toBe("STALE_PROMPT");
  });

  /** Names on screen and on the switch button, by their drawn position. */
  const screen = (game: Game, drawn: string[]) => {
    const { prompt, other } = game.view(player("p1")).secret!;
    return [prompt, other].map((each) => each && drawn.indexOf(each.id));
  };

  it("owes one name at most, with only a choice between two names", () => {
    const game = ready().open();
    const drawn = [...game.turn.queue];
    expect(codeOf(() => game.act("switch"))).toBe("SKIP_UNAVAILABLE");
    game.act("skip");
    expect(screen(game, drawn)).toEqual([1, 0]);
    expect(game.view(player("p1")).secret!.canSkip).toBe(false);
    expect(codeOf(() => game.act("skip"))).toBe("SKIP_UNAVAILABLE");
    game.act("switch");
    expect(screen(game, drawn)).toEqual([0, 1]);
    expect(codeOf(() => game.act("skip"))).toBe("SKIP_UNAVAILABLE");
    game.act("switch");
    expect(screen(game, drawn)).toEqual([1, 0]);
  });

  it("keeps the skipped name within reach until it is guessed", () => {
    const game = ready().open();
    const drawn = [...game.turn.queue];
    game.act("skip").act("guess");
    expect(screen(game, drawn)).toEqual([2, 0]);
    // Guessing it returns to the name that was left for it, not to a new one.
    game.act("switch").act("guess");
    expect(screen(game, drawn)).toEqual([2, null]);
    game.act("guess");
    expect(screen(game, drawn)).toEqual([3, null]);
  });

  it("can skip again once the skipped name is guessed, not before", () => {
    const game = ready().open();
    const drawn = [...game.turn.queue];
    game.act("skip").act("guess");
    expect(codeOf(() => game.act("skip"))).toBe("SKIP_UNAVAILABLE");
    game.act("switch").act("guess");
    expect(game.view(player("p1")).secret!.canSkip).toBe(true);
    game.act("skip");
    expect(screen(game, drawn)).toEqual([3, 2]);
    expect(codeOf(() => game.act("skip"))).toBe("SKIP_UNAVAILABLE");
  });

  it("ends with the skipped name if nobody went back to it", () => {
    const game = ready().open();
    const drawn = [...game.turn.queue];
    game.act("skip").act("guess").act("guess").act("guess");
    expect(screen(game, drawn)).toEqual([0, null]);
    expect(game.act("guess").turn.closeReason).toBe("empty");
  });

  it("cannot skip the last name, and has a new skip next time", () => {
    const game = ready().open().act("skip").timeOut().open().act("skip");
    game.act("guess").act("guess").act("guess").timeOut().open();
    expect(game.turn.queue).toHaveLength(1);
    expect(game.view(player("p2")).secret!.canSkip).toBe(false);
    expect(codeOf(() => game.act("skip"))).toBe("SKIP_UNAVAILABLE");
  });

  it("obeys nobody but the clue giver, not even the host", () => {
    const game = ready().open();
    const fields = { turnId: game.turn.id, promptId: game.turn.queue[0] };
    for (const actor of [host, player("p2"), player("p3")]) {
      expect(codeOf(() => game.run(actor, "guess", fields))).toBe("FORBIDDEN");
      expect(codeOf(() => game.run(actor, "skip", fields))).toBe("FORBIDDEN");
      expect(codeOf(() => game.run(actor, "switch", fields))).toBe("FORBIDDEN");
    }
  });

  it("accepts a tap that was still on its way at the deadline", () => {
    const game = ready().open();
    game.now = game.turn.deadlineAt + GRACE_MS - 1;
    game.act("guess");
    game.now += 1;
    expect(codeOf(() => game.act("guess"))).toBe("TURN_CLOSED");
    game.timeOut();
    expect(game.turn).toMatchObject({ closeReason: "deadline" });
    expect(game.view().scores).toEqual([1, 0]);
  });

  it("tells nobody the name once the time is up", () => {
    const game = ready().open().act("skip");
    const textOf = (id: string) =>
      game.state.prompts.find((prompt) => prompt.id === id)!.text;
    const seen = game.turn.queue.slice(0, 2).map(textOf);
    const during = JSON.stringify(game.view(player("p1")));
    for (const text of seen) expect(during).toContain(text);
    game.timeOut();
    for (const id of ["p1", "p2", "p3", "p4"]) {
      const { ownSubmissions, ...rest } = game.view(player(id));
      expect(ownSubmissions).toHaveLength(1);
      for (const text of seen) expect(JSON.stringify(rest)).not.toContain(text);
    }
  });
});

describe("three rounds", () => {
  it("replays all names in each round, alternating teams and players", () => {
    const game = ready();
    const played: [number, number, string][] = [];
    const record = (guesses: number) => {
      game.play(guesses);
      const { round, team, performerId } = game.turn;
      played.push([round, team, performerId]);
    };
    record(1);
    record(3);
    expect(game.turn.closeReason).toBe("empty");
    expect(game.view()).toMatchObject({
      phase: "WAITING",
      round: 1,
      prompts: { total: 4, left: 4 },
      next: { round: 1, team: 0, performerId: "p2" },
      follower: null,
    });
    record(2);
    record(0);
    record(2);
    record(4);
    expect(played).toEqual([
      [0, 0, "p1"],
      [0, 1, "p3"],
      [1, 0, "p2"],
      [1, 1, "p4"],
      [1, 0, "p1"],
      [2, 1, "p3"],
    ]);
    expect(game.view()).toMatchObject({
      phase: "FINISHED",
      next: null,
      scores: [5, 7],
      roundScores: [
        [1, 3],
        [4, 0],
        [0, 4],
      ],
      ranks: [2, 1],
    });
    expect([...game.view().names!].sort()).toEqual([...names].sort());
    expect(codeOf(() => game.guarded(player("p4"), "start"))).toBe(
      "WRONG_PHASE"
    );
  });

  it("tells who follows the running turn", () => {
    const game = ready();
    const followers: (string | null)[] = [];
    for (let turn = 0; turn < 4; turn++) {
      const { follower } = game.open().view(player("p1"));
      followers.push(follower);
      expect(game.timeOut().view().next!.performerId).toBe(follower);
    }
    expect(followers).toEqual(["p3", "p2", "p4", "p1"]);
  });

  it("plays only the names left in the round", () => {
    const game = ready().open().act("guess").act("guess");
    const guessed = game.turn.guesses.map(({ promptId }) => promptId);
    game.timeOut().open();
    expect(game.turn.queue).toHaveLength(2);
    for (const id of guessed) expect(game.turn.queue).not.toContain(id);
  });

  it("draws a new order for every turn", () => {
    const orders = new Set(
      Array.from({ length: 20 }, (_, index) => {
        const game = ready();
        game.seed = `seed ${index}`;
        return game.open().turn.queue.join();
      })
    );
    expect(orders.size).toBeGreaterThan(5);
  });

  it("lets the host replace an absent clue giver for one turn", () => {
    const game = ready();
    const substitute = (performerId: string) =>
      game.guarded(host, "substitute", { performerId });
    expect(codeOf(() => substitute("p3"))).toBe("INVALID_TEAMS");
    substitute("p2");
    expect(codeOf(() => game.guarded(player("p1"), "start"))).toBe("FORBIDDEN");
    game.play(0).play(0);
    expect(game.state.turns.map((turn) => turn.performerId)).toEqual([
      "p2",
      "p3",
    ]);
    expect(game.view().next!.performerId).toBe("p2");
  });

  it("ranks tied teams equally", () => {
    expect(rank([3, 3])).toEqual([1, 1]);
    expect(rank([1, 5, 5])).toEqual([3, 1, 1]);
  });
});

describe("a turn that empties the bowl", () => {
  /** The first clue giver guesses every name and has this much time left. */
  const emptied = (rest: number, game = ready()) => {
    game.open();
    game.act("guess").act("guess").act("guess");
    game.now = game.turn.deadlineAt - rest;
    return game.act("guess");
  };

  it("goes on in the next round with the time it had left", () => {
    const game = emptied(20_400);
    expect(game.view()).toMatchObject({
      phase: "WAITING",
      round: 1,
      prompts: { left: 4 },
      next: { round: 1, team: 0, performerId: "p1", secondsLeft: 21 },
    });
    // The clock stands still until the same clue giver starts it again.
    game.now += 600_000;
    expect(codeOf(() => game.guarded(player("p3"), "start"))).toBe("FORBIDDEN");
    game.open();
    expect(game.turn).toMatchObject({
      round: 1,
      performerId: "p1",
      deadlineAt: game.now + 20_400,
    });
    expect(game.view().turn!.fullMs).toBe(TURN);
  });

  it("takes nobody's place in the order", () => {
    const game = emptied(20_000).open();
    expect(game.view().follower).toBe("p3");
    game.timeOut();
    expect(game.view().next).toMatchObject({
      team: 1,
      performerId: "p3",
      secondsLeft: null,
    });
    game.play(0);
    expect(game.view().next!.performerId).toBe("p2");
  });

  it("can go on through every round until the game is over", () => {
    const game = emptied(20_000);
    emptied(5_000, game);
    expect(game.view().next).toMatchObject({ round: 2, secondsLeft: 5 });
    emptied(1_000, game);
    expect(game.view()).toMatchObject({
      phase: "FINISHED",
      next: null,
      scores: [12, 0],
    });
  });

  it.each([999, 0, -GRACE_MS + 1])(
    "is over with %i milliseconds left",
    (rest) => {
      expect(emptied(rest).view().next).toMatchObject({
        team: 1,
        performerId: "p3",
        secondsLeft: null,
      });
    }
  );

  it("goes on in the same round if a guess did not count", () => {
    const game = emptied(20_000);
    const [mistake] = game.turn.guesses;
    game.recount(mistake!.promptId);
    expect(game.view().next).toMatchObject({
      round: 0,
      performerId: "p1",
      secondsLeft: 20,
    });
    expect(game.open().turn.queue).toEqual([mistake!.promptId]);
  });

  it("can be rebuilt from the log", () => {
    const game = emptied(20_000).open().act("skip").timeOut();
    const saved = JSON.parse(JSON.stringify(game.events)) as MatchEvent[];
    expect(replay(fishbowl, game.settings, saved)).toEqual(game.state);
  });

  it("can be finished by a teammate", () => {
    const game = emptied(20_000);
    game.guarded(host, "substitute", { performerId: "p2" }).open();
    expect(game.turn).toMatchObject({
      performerId: "p2",
      deadlineAt: game.now + 20_000,
    });
    expect(game.timeOut().view().next!.performerId).toBe("p3");
  });
});

describe("correcting the score", () => {
  it("returns the name to the bowl until the next turn starts", () => {
    const game = ready().play(2);
    const [mistake] = game.turn.guesses;
    const turnId = game.turn.id;
    game.recount(mistake!.promptId);
    expect(game.view()).toMatchObject({ scores: [1, 0], prompts: { left: 3 } });
    game.recount(mistake!.promptId, true);
    expect(game.view()).toMatchObject({ scores: [2, 0], prompts: { left: 2 } });

    game.recount(mistake!.promptId).open();
    expect(game.turn.queue).toContain(mistake!.promptId);
    const late = { turnId, promptId: mistake!.promptId, counted: true };
    game.timeOut();
    expect(codeOf(() => game.run(host, "recount", late))).toBe("TURN_CLOSED");
  });

  it("reopens a round that seemed over", () => {
    const game = ready().play(4);
    expect(game.view().round).toBe(1);
    game.recount(game.turn.guesses[0]!.promptId);
    expect(game.view()).toMatchObject({
      round: 0,
      prompts: { left: 1 },
      next: { round: 0, team: 1 },
    });
  });

  it("reopens a game that seemed over", () => {
    const game = ready().play(4).play(4).play(4);
    expect(fishbowl.status(game.state).finished).toBe(true);
    game.recount(game.turn.guesses[0]!.promptId);
    expect(fishbowl.status(game.state).finished).toBe(false);
    expect(game.view()).toMatchObject({
      phase: "WAITING",
      round: 2,
      names: null,
    });
    game.play(1);
    expect(game.view()).toMatchObject({ phase: "FINISHED", scores: [7, 5] });
  });

  it("is up to the host, not even to the clue giver", () => {
    const game = ready().play(1);
    const fields = {
      turnId: game.turn.id,
      promptId: game.turn.guesses[0]!.promptId,
      counted: false,
    };
    for (const id of ["p1", "p2", "p3"]) {
      expect(codeOf(() => game.run(player(id), "recount", fields))).toBe(
        "FORBIDDEN"
      );
    }
  });
});

describe("secrecy", () => {
  it("shows a name to its writer and the clue giver only", () => {
    const game = ready().open().act("guess");
    const visibleTo = (actor: Actor) =>
      names.filter((name) => JSON.stringify(game.view(actor)).includes(name));
    expect(visibleTo(host)).toEqual([]);
    expect(visibleTo({ id: "tv", role: "display" })).toEqual([]);
    expect(visibleTo(player("late"))).toEqual([]);
    expect(visibleTo(player("p2"))).toEqual([names[1]]);
    expect(visibleTo(player("p3"))).toEqual([names[2]]);
    expect(JSON.stringify(game.view(player("p1")).secret)).not.toContain(
      "queue"
    );
  });

  it("shows the host what was guessed, but only after the turn", () => {
    const game = ready().open().act("guess");
    const [guessed] = game.turn.guesses;
    const unguessed = game.turn.queue;
    expect(game.view().guesses).toBeNull();
    game.timeOut();
    expect(game.view().guesses).toMatchObject([
      { id: guessed!.promptId, counted: true },
    ]);
    for (const id of unguessed) {
      expect(JSON.stringify(game.view())).not.toContain(`"${id}"`);
    }
    for (const actor of [
      player("p1"),
      { id: "tv", role: "display" } as Actor,
    ]) {
      expect(game.view(actor)).toMatchObject({ secret: null, guesses: null });
    }
  });

  it("never says who wrote a name", () => {
    const game = ready().play(4).play(4).play(4);
    for (const actor of [host, ...players.map(player)]) {
      expect(JSON.stringify(game.view(actor))).not.toContain("contributor");
    }
    // Their order must not follow the order of writing either.
    const orders = new Set(
      Array.from({ length: 10 }, (_, index) => {
        const other = new Game().collect();
        other.seed = `seed ${index}`;
        other.guarded(host, "lockPool");
        return other.state.prompts.map(({ text }) => text).join();
      })
    );
    expect(orders.size).toBeGreaterThan(3);
  });
});

describe("the log", () => {
  it("rebuilds the exact state", () => {
    const game = ready({ maxPrompts: 3 }).play(1);
    game.recount(game.turn.guesses[0]!.promptId);
    game
      .play(4)
      .open()
      .act("skip")
      .act("switch")
      .act("guess")
      .timeOut()
      .play(3)
      .play(4);
    expect(game.state.phase).toBe("FINISHED");
    const saved = JSON.parse(JSON.stringify(game.events)) as MatchEvent[];
    expect(replay(fishbowl, game.settings, saved)).toEqual(game.state);
  });

  it("changes nothing when a command is refused", () => {
    const game = ready().open();
    const before = structuredClone(game.state);
    codeOf(() => game.act("guess", "prompt-99"));
    codeOf(() => game.guarded(host, "lockPool"));
    expect(game.state).toEqual(before);
  });

  it("returns the same state when no deadline is due", () => {
    const { state, turn } = ready().open();
    expect(fishbowl.reconcile(state, turn.deadlineAt)).toBe(state);
    expect(fishbowl.status(state).deadline).toBe(turn.deadlineAt + GRACE_MS);
  });
});
