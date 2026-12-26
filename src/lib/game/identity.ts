import type { Method } from "./visit";

export const GAME_NAME = "上玄月";

export const HOST_NAMES = {
  lot: "上上",
  coins: "玄机",
  tarot: "月见",
} as const satisfies Record<Method, string>;
