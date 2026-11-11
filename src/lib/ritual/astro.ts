export interface SunSign {
  name: string;
  symbol: string;
  element: "火" | "土" | "风" | "水";
}

/** Each entry starts on the given month/day; boundaries vary by a day in some years. */
const SIGNS: [number, number, string, string, SunSign["element"]][] = [
  [1, 20, "水瓶座", "♒", "风"],
  [2, 19, "双鱼座", "♓", "水"],
  [3, 21, "白羊座", "♈", "火"],
  [4, 20, "金牛座", "♉", "土"],
  [5, 21, "双子座", "♊", "风"],
  [6, 22, "巨蟹座", "♋", "水"],
  [7, 23, "狮子座", "♌", "火"],
  [8, 23, "处女座", "♍", "土"],
  [9, 23, "天秤座", "♎", "风"],
  [10, 24, "天蝎座", "♏", "水"],
  [11, 23, "射手座", "♐", "火"],
  [12, 22, "摩羯座", "♑", "土"],
];

export function sunSignOf(date: string): SunSign {
  const [, month, day] = date.split("-").map(Number);
  let found = SIGNS[SIGNS.length - 1];
  for (const sign of SIGNS) {
    if (month > sign[0] || (month === sign[0] && day >= sign[1])) found = sign;
  }
  const [, , name, symbol, element] = found;
  return { name, symbol, element };
}

/** YYYY-MM-DD in Asia/Shanghai. */
export function beijingDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export const EARTHLY_BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

/** 1 (子) … 12 (亥) for an hour 0–23. */
export function hourBranch(hour: number): number {
  return (Math.floor((hour + 1) / 2) % 12) + 1;
}
