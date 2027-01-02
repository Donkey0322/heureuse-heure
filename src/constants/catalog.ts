export type Game = {
  id: "fishbowl" | "picture-quiz";
  /** Enable a game only once its playable route is ready. */
  available: boolean;
};

export const catalog: Game[] = [
  { id: "fishbowl", available: true },
  { id: "picture-quiz", available: false },
];
