export type Game = {
  id: string;
  title: string;
  players: string;
  /** Enable a game only once its playable route is ready. */
  available: boolean;
};

export const catalog: Game[] = [
  {
    id: "fishbowl",
    title: "Fishbowl",
    players: "4+ players · 2 teams",
    available: true,
  },
  {
    id: "picture-quiz",
    title: "Picture Quiz",
    players: "1 host + players",
    available: false,
  },
];
