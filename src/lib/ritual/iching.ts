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

/** Xiantian numbering used by Meihua Yishu: 1 乾 … 8 坤. */
export const XIANTIAN: TrigramName[] = ["乾", "兑", "离", "震", "巽", "坎", "艮", "坤"];

export interface Hexagram {
  number: number;
  name: string;
  upper: TrigramName;
  lower: TrigramName;
  gist: string;
}

const TABLE: [string, TrigramName, TrigramName, string][] = [
  ["乾", "乾", "乾", "刚健进取，自强不息"],
  ["坤", "坤", "坤", "厚德载物，顺势而为"],
  ["屯", "坎", "震", "万事开头难，宜积蓄"],
  ["蒙", "艮", "坎", "初识未明，宜求教"],
  ["需", "坎", "乾", "等待时机，饮食宴乐"],
  ["讼", "乾", "坎", "争执难免，宜和解"],
  ["师", "坤", "坎", "众志成城，需有章法"],
  ["比", "坎", "坤", "亲近相辅，择善而从"],
  ["小畜", "巽", "乾", "小有积累，密云未雨"],
  ["履", "乾", "兑", "如履虎尾，谨慎前行"],
  ["泰", "坤", "乾", "天地交泰，小往大来"],
  ["否", "乾", "坤", "上下不通，宜守待时"],
  ["同人", "乾", "离", "志同道合，与人同心"],
  ["大有", "离", "乾", "丰盛富有，光明普照"],
  ["谦", "坤", "艮", "谦虚受益，山藏地中"],
  ["豫", "震", "坤", "愉悦安乐，预作准备"],
  ["随", "兑", "震", "随机应变，顺从时宜"],
  ["蛊", "艮", "巽", "整治积弊，除旧布新"],
  ["临", "坤", "兑", "亲临其事，好运将至"],
  ["观", "巽", "坤", "观察省思，以身作则"],
  ["噬嗑", "离", "震", "咬破阻碍，明断是非"],
  ["贲", "艮", "离", "文饰修美，内实为本"],
  ["剥", "艮", "坤", "剥落衰退，宜静守"],
  ["复", "坤", "震", "一阳来复，重新开始"],
  ["无妄", "乾", "震", "真诚无妄，勿起贪念"],
  ["大畜", "艮", "乾", "厚积薄发，蓄德养贤"],
  ["颐", "艮", "震", "颐养身心，慎言节食"],
  ["大过", "兑", "巽", "负重过度，宜调整"],
  ["坎", "坎", "坎", "重重险阻，守信可渡"],
  ["离", "离", "离", "光明依附，柔顺中正"],
  ["咸", "兑", "艮", "感应相通，两情相悦"],
  ["恒", "震", "巽", "持之以恒，守常不变"],
  ["遁", "乾", "艮", "适时退避，保全实力"],
  ["大壮", "震", "乾", "声势壮大，勿恃强"],
  ["晋", "离", "坤", "旭日东升，步步高升"],
  ["明夷", "坤", "离", "光明受损，韬光养晦"],
  ["家人", "巽", "离", "家和事兴，各守其位"],
  ["睽", "离", "兑", "意见相左，求同存异"],
  ["蹇", "坎", "艮", "前路艰难，宜反求诸己"],
  ["解", "震", "坎", "困难化解，宜速行动"],
  ["损", "艮", "兑", "先损后益，舍得之道"],
  ["益", "巽", "震", "增益进取，利有所往"],
  ["夬", "兑", "乾", "当机立断，决而能和"],
  ["姤", "乾", "巽", "不期而遇，防微杜渐"],
  ["萃", "兑", "坤", "聚集会合，人心所向"],
  ["升", "坤", "巽", "稳步上升，积小成大"],
  ["困", "兑", "坎", "处境困乏，守志待时"],
  ["井", "坎", "巽", "井养不穷，修身惠人"],
  ["革", "兑", "离", "变革时至，顺天应人"],
  ["鼎", "离", "巽", "鼎新立制，稳重成器"],
  ["震", "震", "震", "惊雷震动，有惊无险"],
  ["艮", "艮", "艮", "适可而止，静定安守"],
  ["渐", "巽", "艮", "循序渐进，水到渠成"],
  ["归妹", "震", "兑", "名分未正，勿操之过急"],
  ["丰", "震", "离", "盛大丰满，居安思危"],
  ["旅", "离", "艮", "羁旅在外，谨慎守正"],
  ["巽", "巽", "巽", "柔顺渗透，随风而入"],
  ["兑", "兑", "兑", "喜悦和乐，以诚相待"],
  ["涣", "巽", "坎", "涣散之时，凝聚人心"],
  ["节", "坎", "兑", "节制有度，适可而止"],
  ["中孚", "巽", "兑", "诚信于中，感化万物"],
  ["小过", "震", "艮", "小有过越，宜下不宜上"],
  ["既济", "坎", "离", "大功告成，慎终如始"],
  ["未济", "离", "坎", "事未完成，仍需努力"],
];

export const HEXAGRAMS: Hexagram[] = TABLE.map(([name, upper, lower, gist], index) => ({
  number: index + 1,
  name,
  upper,
  lower,
  gist,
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

export interface MeihuaCast {
  upper: number;
  lower: number;
  moving: number;
  hexagram: Hexagram;
}

export function readMeihua(upper: number, lower: number, moving: number): MeihuaCast {
  return {
    upper,
    lower,
    moving,
    hexagram: hexagramOf(XIANTIAN[upper - 1], XIANTIAN[lower - 1]),
  };
}

export const LINE_NAMES = ["初", "二", "三", "四", "五", "上"];
