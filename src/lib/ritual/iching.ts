export type TrigramName = "乾" | "兑" | "离" | "震" | "巽" | "坎" | "艮" | "坤";

/** Lines are bottom to top; 1 is yang. */
export const TRIGRAMS: Record<TrigramName, { lines: [number, number, number]; image: string }> = {
  乾: { lines: [1, 1, 1], image: "天" },
  兑: { lines: [1, 1, 0], image: "泽" },
  离: { lines: [1, 0, 1], image: "火" },
  震: { lines: [1, 0, 0], image: "雷" },
  巽: { lines: [0, 1, 1], image: "风" },
  坎: { lines: [0, 1, 0], image: "水" },
  艮: { lines: [0, 0, 1], image: "山" },
  坤: { lines: [0, 0, 0], image: "地" },
};

/** Xiantian trigram order: 1 乾 … 8 坤. */
export const XIANTIAN: TrigramName[] = ["乾", "兑", "离", "震", "巽", "坎", "艮", "坤"];

export interface Hexagram {
  number: number;
  name: string;
  upper: TrigramName;
  lower: TrigramName;
}

const TABLE: [string, TrigramName, TrigramName][] = [
  ["乾", "乾", "乾"],
  ["坤", "坤", "坤"],
  ["屯", "坎", "震"],
  ["蒙", "艮", "坎"],
  ["需", "坎", "乾"],
  ["讼", "乾", "坎"],
  ["师", "坤", "坎"],
  ["比", "坎", "坤"],
  ["小畜", "巽", "乾"],
  ["履", "乾", "兑"],
  ["泰", "坤", "乾"],
  ["否", "乾", "坤"],
  ["同人", "乾", "离"],
  ["大有", "离", "乾"],
  ["谦", "坤", "艮"],
  ["豫", "震", "坤"],
  ["随", "兑", "震"],
  ["蛊", "艮", "巽"],
  ["临", "坤", "兑"],
  ["观", "巽", "坤"],
  ["噬嗑", "离", "震"],
  ["贲", "艮", "离"],
  ["剥", "艮", "坤"],
  ["复", "坤", "震"],
  ["无妄", "乾", "震"],
  ["大畜", "艮", "乾"],
  ["颐", "艮", "震"],
  ["大过", "兑", "巽"],
  ["坎", "坎", "坎"],
  ["离", "离", "离"],
  ["咸", "兑", "艮"],
  ["恒", "震", "巽"],
  ["遁", "乾", "艮"],
  ["大壮", "震", "乾"],
  ["晋", "离", "坤"],
  ["明夷", "坤", "离"],
  ["家人", "巽", "离"],
  ["睽", "离", "兑"],
  ["蹇", "坎", "艮"],
  ["解", "震", "坎"],
  ["损", "艮", "兑"],
  ["益", "巽", "震"],
  ["夬", "兑", "乾"],
  ["姤", "乾", "巽"],
  ["萃", "兑", "坤"],
  ["升", "坤", "巽"],
  ["困", "兑", "坎"],
  ["井", "坎", "巽"],
  ["革", "兑", "离"],
  ["鼎", "离", "巽"],
  ["震", "震", "震"],
  ["艮", "艮", "艮"],
  ["渐", "巽", "艮"],
  ["归妹", "震", "兑"],
  ["丰", "震", "离"],
  ["旅", "离", "艮"],
  ["巽", "巽", "巽"],
  ["兑", "兑", "兑"],
  ["涣", "巽", "坎"],
  ["节", "坎", "兑"],
  ["中孚", "巽", "兑"],
  ["小过", "震", "艮"],
  ["既济", "坎", "离"],
  ["未济", "离", "坎"],
];

export const HEXAGRAMS: Hexagram[] = TABLE.map(([name, upper, lower], index) => ({
  number: index + 1,
  name,
  upper,
  lower,
}));

export function hexagramOf(upper: TrigramName, lower: TrigramName): Hexagram {
  return HEXAGRAMS.find((item) => item.upper === upper && item.lower === lower)!;
}

function trigramOf(lines: number[]): TrigramName {
  const key = lines.join("");
  return (Object.keys(TRIGRAMS) as TrigramName[]).find(
    (name) => TRIGRAMS[name].lines.join("") === key,
  )!;
}

/** Bottom-to-top yin/yang lines (1 yang, 0 yin) to a hexagram. */
export function hexagramFromLines(lines: number[]): Hexagram {
  return hexagramOf(trigramOf(lines.slice(3, 6)), trigramOf(lines.slice(0, 3)));
}

export function fullName(hexagram: Hexagram): string {
  const upper = TRIGRAMS[hexagram.upper].image;
  const lower = TRIGRAMS[hexagram.lower].image;
  if (hexagram.upper === hexagram.lower) return `${hexagram.name}为${upper}`;
  return `${upper}${lower}${hexagram.name}`;
}

export type CoinLine = 6 | 7 | 8 | 9;

export interface CoinCast {
  lines: CoinLine[];
  primary: Hexagram;
  changing: number[];
  resulting?: Hexagram;
}

/** Three-coin method: heads 3, tails 2; 6 old yin and 9 old yang are changing lines. */
export function readCoins(lines: CoinLine[]): CoinCast {
  const primary = hexagramFromLines(lines.map((value) => (value % 2 === 1 ? 1 : 0)));
  const changing = lines.flatMap((value, index) => (value === 6 || value === 9 ? [index + 1] : []));
  const resulting = changing.length
    ? hexagramFromLines(
        lines.map((value) => (value === 9 ? 0 : value === 6 ? 1 : value % 2 === 1 ? 1 : 0)),
      )
    : undefined;
  return { lines, primary, changing, ...(resulting ? { resulting } : {}) };
}

export const LINE_NAMES = ["初", "二", "三", "四", "五", "上"];
