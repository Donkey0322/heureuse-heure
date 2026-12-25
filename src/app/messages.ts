import type { ErrorCode, ErrorDetails } from "../types/protocol.ts";

type Message = string | ((details: ErrorDetails) => string);

const messages: Partial<Record<ErrorCode, Message>> = {
  DUPLICATE_PROMPT: ({ part }) =>
    `這個${part === "action" ? "動作" : "地點"}已經有人出過了，換一個吧。`,
  FORBIDDEN: "你沒有權限這樣做。",
  GAME_UNAVAILABLE: "找不到這個遊戲。",
  INSUFFICIENT_PROMPTS: ({ needed, available }) =>
    `題目還不夠：需要 ${needed} 題，目前只湊得出 ${available} 題。`,
  INVALID_COMMAND: "資料格式不正確，請檢查後再試一次。",
  INVALID_SETTINGS: ({ minimumMaxPairs }) =>
    minimumMaxPairs
      ? `已經有人交了 ${minimumMaxPairs} 題，每人題數不能低於 ${minimumMaxPairs}。`
      : "設定超出範圍，請調整後再試一次。",
  INVALID_TEAMS: ({ minimumTeamSize }) =>
    `分隊有問題，請確認每隊至少 ${minimumTeamSize ?? 2} 人。`,
  QUOTA_EXCEEDED: ({ maxPairs }) => `每人最多只能出 ${maxPairs} 題。`,
  RATE_LIMITED: "嘗試太多次了，請等一分鐘再試。",
  ROOM_EXPIRED: "這個房間已經結束了。",
  ROOM_FULL: "房間已經滿了。",
  ROOM_NOT_FOUND: "找不到這個房間，請確認房號。",
  STALE_MATCH: "遊戲已經換了，畫面會自動更新。",
  STALE_REVISION: "這一題剛剛在別的地方改過了，請確認最新內容後再試一次。",
  STALE_VERSION: "設定剛剛被改過，請確認最新內容後再試一次。",
  UNAUTHENTICATED: "找不到你在這個房間的紀錄，請重新加入。",
  UNAVAILABLE: "連不上伺服器，請稍後再試。",
  WRONG_PHASE: "遊戲已經進到下一步，不能再改了。",
};

export function messageFor(code: ErrorCode, details: ErrorDetails = {}) {
  const message = messages[code] ?? "發生錯誤，請再試一次。";
  return typeof message === "string" ? message : message(details);
}
