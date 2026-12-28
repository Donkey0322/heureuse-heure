export type Game = {
  id: string;
  title: string;
  description: string;
  players: string;
  equipment: string;
  /** Enable a game only once its playable route is ready. */
  available: boolean;
};

export const catalog: Game[] = [
  {
    id: "fishbowl",
    title: "Fishbowl",
    description:
      "Everyone secretly writes down famous people and characters. Two teams guess the same names three times: described freely, in one word, then acted out.",
    players: "4 or more, in two teams",
    equipment: "A phone each, and a computer or TV for the scores",
    available: true,
  },
  {
    id: "picture-quiz",
    title: "Picture Quiz",
    description:
      "A photo zooms out step by step. The sooner you guess it, the more you score.",
    players: "1 host and players",
    equipment: "A projector and a phone each",
    available: false,
  },
];
