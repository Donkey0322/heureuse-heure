import type { AnyGame } from "../../types/game.ts";

import { GameError } from "./error.ts";
import { fishbowl } from "./fishbowl/index.ts";

const games: readonly AnyGame[] = [fishbowl];

export function getGame(id: string): AnyGame {
  const game = games.find((candidate) => candidate.id === id);
  if (!game) throw new GameError("GAME_UNAVAILABLE");
  return game;
}

export { fishbowl };
