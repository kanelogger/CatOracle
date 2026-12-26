import { TRIGRAMS, XIANTIAN, fullName, readCoins, type CoinLine } from "@/lib/ritual/iching";

const names = { 6: "老阴", 7: "少阳", 8: "少阴", 9: "老阳" };
const counts = { 6: "三背", 7: "一字两背", 8: "两字一背", 9: "三字" };
const ordinal = ["一", "二", "三", "四", "五", "六"];

/** Reveal a trigram only once all three of its lines have actually landed. */
export function seal(lines: CoinLine[], base: 0 | 3) {
  if (lines.length < base + 3) return;
  const name = XIANTIAN.find((key) =>
    TRIGRAMS[key].lines.every((bit, i) => lines[i + base] % 2 === bit),
  )!;
  return { name, image: TRIGRAMS[name].image };
}

export function castHint(lines: CoinLine[], active: boolean) {
  const n = lines.length;
  if (n === 6) return "六爻已成 · " + fullName(readCoins(lines).primary);
  if (active) {
    if (n === 2) return "第三掷 · 下卦将成";
    if (n === 5) return "最后一掷 · 上下合卦";
    return "第" + ordinal[n] + "掷 · " + (n < 3 ? "下卦" : "上卦") + "第" + ordinal[n % 3] + "爻";
  }
  if (!n) return "按住铜钱，向上滑动后松手";
  const line = lines[n - 1];
  if (n === 3) {
    const lower = seal(lines, 0)!;
    return "三爻" + names[line] + " · 下卦" + lower.name + "为" + lower.image;
  }
  return counts[line] + " · " + (n === 1 ? "初" : ordinal[n - 1]) + "爻" + names[line] +
    (line === 6 ? "变阳" : line === 9 ? "变阴" : "");
}

/** Relative travel from each square hole to its place on the newest line.
 * The tray is 1.22:1, a coin spans 21.4% of its width. The six line centres
 * follow the same bottom-up flex spacing as .lines (18–45% of tray height). */
export function traceTarget(index: number, row: number, x: number, z: number) {
  const line = 0.45 - 0.27 * (0.095 / 2 + row * (1 - 0.095) / 5);
  return {
    x: (index - 1) * 21 - x * 93.46,
    y: (line - 0.67) * 100 / (0.214 * 1.22) - z * 66.87,
  };
}
