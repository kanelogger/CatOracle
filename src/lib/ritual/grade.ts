import { lotByNumber, type LotLevel } from "./lots";

/** The five lot grades already stored on each slip. Display only. */
export const LOT_LEVELS = ["上上", "上", "中", "下", "下下"] as const satisfies readonly LotLevel[];

export function isLotLevel(value: string | undefined): value is LotLevel {
  return value === "上上" || value === "上" || value === "中" || value === "下" || value === "下下";
}

/** Seal text. Reads the lot grade and ignores the stored verdict. */
export function gradeFromLotNumber(number: number | undefined): LotLevel | undefined {
  if (number == null) return undefined;
  const level = lotByNumber(number)?.level;
  return isLotLevel(level) ? level : undefined;
}

export function gradeTone(level: string | undefined): "good" | "even" | "bad" | "pending" {
  if (level === "上上" || level === "上") return "good";
  if (level === "中") return "even";
  if (level === "下" || level === "下下") return "bad";
  return "pending";
}
