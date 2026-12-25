import type { AnyGame, MatchEvent } from "../../types/game.ts";

/** Rebuilds a match's state from its log. */
export function replay(
  game: AnyGame,
  settings: unknown,
  events: readonly MatchEvent[],
): unknown {
  let state = game.init(game.parseSettings(settings));
  for (const event of events) {
    state =
      event.kind === "deadline"
        ? game.reconcile(state, event.now)
        : game.apply(
            state,
            event.actor,
            game.parseCommand(event.command),
            event.context,
          );
  }
  return state;
}
