import type { ErrorCode } from "../types/protocol.ts";

const messages: Partial<Record<ErrorCode, string>> = {
  FORBIDDEN: "你沒有權限這樣做。",
  GAME_UNAVAILABLE: "找不到這個遊戲。",
  INVALID_COMMAND: "資料格式不正確，請檢查後再試一次。",
  INVALID_SETTINGS: "設定超出範圍，請調整後再試一次。",
  RATE_LIMITED: "嘗試太多次了，請等一分鐘再試。",
  ROOM_EXPIRED: "這個房間已經結束了。",
  ROOM_FULL: "房間已經滿了。",
  ROOM_NOT_FOUND: "找不到這個房間，請確認房號。",
  STALE_MATCH: "遊戲已經換了，畫面會自動更新。",
  STALE_VERSION: "設定剛剛被改過，請確認最新內容後再試一次。",
  UNAUTHENTICATED: "找不到你在這個房間的紀錄，請重新加入。",
  UNAVAILABLE: "連不上伺服器，請稍後再試。",
  WRONG_PHASE: "遊戲已經進到下一步，不能再改了。",
};

export const messageFor = (code: ErrorCode) =>
  messages[code] ?? "發生錯誤，請再試一次。";
