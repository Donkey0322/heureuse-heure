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
    description: "Everyone secretly writes places and actions. Teams take turns acting out the mixed-up scenes for their teammates to guess.",
    players: "1 host and at least 4 players",
    equipment: "A phone each",
    available: true,
  },
  {
    id: "picture-quiz",
    title: "Picture Quiz",
    description: "A photo zooms out step by step. The sooner you guess it, the more you score.",
    players: "1 host and players",
    equipment: "A projector and a phone each",
    available: false,
  },
];
