import type { CoinLine } from "../ritual/iching";
import { LOT_COUNT } from "../ritual/lots";
import { TAROT } from "../ritual/tarot";

export type Outcome =
  | { method: "lot"; number: number }
  | { method: "coins"; lines: CoinLine[] }
  | { method: "tarot"; index: number; reversed: boolean };

export type Method = Outcome["method"];

export interface Visit {
  id: string;
  question: string;
  date?: string;
  createdAt: string;
  outcome: Outcome;
  /** Local replay only. Each row holds the three landed coins from left to right. */
  tosses?: string[];
  content: string;
  modelName: string;
  isDemo: boolean;
  partial?: boolean;
}

export const MAX_ANSWER = 100_000;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function validQuestion(value: unknown): value is string {
  return (
    typeof value === "string" &&
    !!value.trim() &&
    [...value].length <= 1200 &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value)
  );
}

/** Only ordinals and real coin faces cross the boundary. Names and meanings come from local data. */
export function parseOutcome(value: unknown): Outcome | undefined {
  if (!isRecord(value)) return;
  const { method, number, lines, index, reversed } = value;
  if (
    method === "lot" &&
    typeof number === "number" &&
    Number.isInteger(number) &&
    number >= 1 &&
    number <= LOT_COUNT
  ) {
    return { method, number };
  }
  if (method === "coins" && Array.isArray(lines) && lines.length === 6) {
    const cast: unknown[] = [...lines];
    if (cast.every((n): n is CoinLine => n === 6 || n === 7 || n === 8 || n === 9)) {
      return { method, lines: cast };
    }
  }
  if (
    method === "tarot" &&
    typeof index === "number" &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < TAROT.length &&
    typeof reversed === "boolean"
  ) {
    return { method, index, reversed };
  }
}
