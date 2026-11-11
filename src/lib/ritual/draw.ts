import { beijingDate, EARTHLY_BRANCHES, hourBranch, sunSignOf, type SunSign } from "./astro";
import {
  fullName,
  LINE_NAMES,
  readCoins,
  readMeihua,
  type CoinCast,
  type CoinLine,
  type MeihuaCast,
} from "./iching";
import { LOT_COUNT, lotByNumber, type Lot } from "./lots";
import { TAROT, type TarotCard } from "./tarot";

/** The serializable outcome of a ritual. Every field is an index the server can verify. */
export interface DrawResult {
  lot: number;
  coins: CoinLine[];
  tarot: { index: number; reversed: boolean };
  meihua: { upper: number; lower: number; moving: number; hour: number };
}

export interface DrawDetails {
  lot: Lot;
  coins: CoinCast;
  tarot: TarotCard & { reversed: boolean };
  meihua: MeihuaCast & { hour: number };
  sunSign: SunSign;
  targetDate: string;
}

export type RandomInt = (maxExclusive: number) => number;

export const secureRandomInt: RandomInt = (maxExclusive) => {
  const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % maxExclusive;
};

function beijingHour(now: Date): number {
  return Number(
    new Intl.DateTimeFormat("en", { timeZone: "Asia/Shanghai", hour: "numeric", hourCycle: "h23" }).format(now),
  );
}

function wrap(value: number, size: number): number {
  return value % size || size;
}

export function createDraw(question: string, now: Date = new Date(), random: RandomInt = secureRandomInt): DrawResult {
  const coins = Array.from({ length: 6 }, () => {
    let sum = 0;
    for (let coin = 0; coin < 3; coin++) sum += random(2) ? 3 : 2;
    return sum as CoinLine;
  });
  const count = [...question.trim()].length;
  const hour = hourBranch(beijingHour(now));
  return {
    lot: random(LOT_COUNT) + 1,
    coins,
    tarot: { index: random(TAROT.length), reversed: random(2) === 1 },
    meihua: { upper: wrap(count, 8), lower: wrap(count + hour, 8), moving: wrap(count + hour, 6), hour },
  };
}

export function isDrawResult(value: unknown): value is DrawResult {
  if (!value || typeof value !== "object") return false;
  const draw = value as Record<string, unknown>;
  const int = (candidate: unknown, min: number, max: number) =>
    Number.isInteger(candidate) && (candidate as number) >= min && (candidate as number) <= max;
  const tarot = draw.tarot as Record<string, unknown> | undefined;
  const meihua = draw.meihua as Record<string, unknown> | undefined;
  return (
    int(draw.lot, 1, LOT_COUNT) &&
    Array.isArray(draw.coins) &&
    draw.coins.length === 6 &&
    draw.coins.every((line) => int(line, 6, 9)) &&
    !!tarot &&
    int(tarot.index, 0, TAROT.length - 1) &&
    typeof tarot.reversed === "boolean" &&
    !!meihua &&
    int(meihua.upper, 1, 8) &&
    int(meihua.lower, 1, 8) &&
    int(meihua.moving, 1, 6) &&
    int(meihua.hour, 1, 12)
  );
}

/** Rebuilds a draw from indices only, so a client cannot inject text through it. */
export function normalizeDraw(draw: DrawResult): DrawResult {
  return {
    lot: draw.lot,
    coins: [...draw.coins],
    tarot: { index: draw.tarot.index, reversed: draw.tarot.reversed },
    meihua: {
      upper: draw.meihua.upper,
      lower: draw.meihua.lower,
      moving: draw.meihua.moving,
      hour: draw.meihua.hour,
    },
  };
}

export function describeDraw(draw: DrawResult, targetDate: string = beijingDate()): DrawDetails {
  return {
    lot: lotByNumber(draw.lot)!,
    coins: readCoins(draw.coins),
    tarot: { ...TAROT[draw.tarot.index], reversed: draw.tarot.reversed },
    meihua: { ...readMeihua(draw.meihua.upper, draw.meihua.lower, draw.meihua.moving), hour: draw.meihua.hour },
    sunSign: sunSignOf(targetDate),
    targetDate,
  };
}

export function changingText(cast: CoinCast): string {
  return cast.changing.length ? cast.changing.map((line) => `${LINE_NAMES[line - 1]}爻`).join("、") : "无变爻";
}

/** Plain-text summary injected into the prompt and used for Markdown export. */
export function drawSummary(details: DrawDetails): string {
  const { lot, coins, tarot, meihua, sunSign } = details;
  return [
    `猫签：第 ${lot.number} 签 · ${lot.level}签 —— ${lot.poem.join("，")}。`,
    `铜钱起卦：本卦「${fullName(coins.primary)}」（${coins.primary.gist}），${changingText(coins)}${
      coins.resulting ? `，之卦「${fullName(coins.resulting)}」（${coins.resulting.gist}）` : ""
    }。`,
    `梅花易数：${EARTHLY_BRANCHES[meihua.hour - 1]}时起数，得「${fullName(meihua.hexagram)}」，动在${
      LINE_NAMES[meihua.moving - 1]
    }爻。`,
    `塔罗：${tarot.numeral} ${tarot.name}（${tarot.catName}）${tarot.reversed ? "逆位" : "正位"} —— ${
      tarot.reversed ? tarot.reversedMeaning : tarot.uprightMeaning
    }。`,
    `占星：目标日期 ${details.targetDate}，太阳落在${sunSign.name}（${sunSign.element}象）。`,
  ].join("\n");
}
