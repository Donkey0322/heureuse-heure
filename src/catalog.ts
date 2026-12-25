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
    description: "每個人偷偷出題，分隊輪流比手畫腳，讓隊友猜出地點和動作。",
    players: "1 位關主，加上至少 4 位參加者",
    equipment: "每人一支手機，投影可有可無",
    available: false,
  },
  {
    id: "picture-quiz",
    title: "看圖猜題",
    description: "照片一步步放大，越早猜中，分數越高。",
    players: "1 位關主，加上參加者",
    equipment: "投影，以及每人一支手機",
    available: false,
  },
];
