import { EARTHLY_BRANCHES } from "./ritual/astro";
import { changingText, describeDraw, type DrawDetails, type DrawResult } from "./ritual/draw";
import { fullName, LINE_NAMES } from "./ritual/iching";
import type { LotLevel } from "./ritual/lots";
import { validateReading, type ArtKey, type OracleReading, type Verdict } from "./reading-schema";

export const DEMO_VERSION = "demo v0.4";
export const DEMO_LABEL = "示例签 · 未调用模型";

const VERDICT_ORDER = ["大吉", "吉", "小吉", "平", "小凶", "凶"] as const satisfies readonly Verdict[];

const LEVEL_INDEX: Record<LotLevel, number> = {
  上上: 0,
  上: 1,
  中: 2,
  下: 4,
  下下: 5,
};

const ELEMENT_LUCK = {
  火: { color: "朱砂", direction: "南方" },
  土: { color: "赭黄", direction: "中央" },
  风: { color: "竹青", direction: "东方" },
  水: { color: "月白", direction: "北方" },
} as const;

function clip(value: string, max: number): string {
  return [...value].slice(0, max).join("");
}

function verdictFor(details: DrawDetails): Verdict {
  const shifted = LEVEL_INDEX[details.lot.level] + (details.tarot.reversed ? 1 : 0);
  return VERDICT_ORDER[Math.min(shifted, VERDICT_ORDER.length - 1)];
}

function art(key: ArtKey, headline: string, text: string) {
  return { key, headline: clip(headline, 14), text };
}

/**
 * Local example reading. Every named sign, hexagram, card and date comes from
 * this draw. It never reuses the fixed DEMO_RESULT essay.
 */
export function demoReadingFromDraw(question: string, draw: DrawResult, targetDate: string): OracleReading {
  const details = describeDraw(draw, targetDate);
  const branch = EARTHLY_BRANCHES[details.meihua.hour - 1];
  const primary = fullName(details.coins.primary);
  const resulting = details.coins.resulting ? fullName(details.coins.resulting) : "";
  const meihuaName = fullName(details.meihua.hexagram);
  const moving = LINE_NAMES[details.meihua.moving - 1];
  const facing = details.tarot.reversed ? "逆位" : "正位";
  const meaning = details.tarot.reversed ? details.tarot.reversedMeaning : details.tarot.uprightMeaning;
  const luck = ELEMENT_LUCK[details.sunSign.element];
  const subject = clip(question.trim(), 18);
  const reading: OracleReading = {
    verdict: verdictFor(details),
    title: clip(`${details.lot.level}签·${details.tarot.catName}`, 20),
    summary: `${DEMO_LABEL}。${DEMO_VERSION}。所问「${subject}」，第 ${details.lot.number} 签为${details.lot.level}签；铜钱本卦「${primary}」${
      resulting ? `，之卦「${resulting}」` : "，无变爻"
    }；塔罗${details.tarot.name}${facing}。下面只复述这次抽出的结果。`,
    arts: [
      art(
        "ziwei",
        `第${details.lot.number}签${details.lot.level}`,
        `示例不排紫微命盘，也未调用模型。这一支是第 ${details.lot.number} 签，${details.lot.level}签。签诗起句「${details.lot.poem[0]}」。${DEMO_VERSION} 只借签意，不推算星曜。`,
      ),
      art(
        "qimen",
        `${branch}时看本卦`,
        `示例不排布奇门局。时辰是${branch}时，铜钱本卦「${primary}」${
          resulting ? `，之卦「${resulting}」` : "，没有变爻"
        }。${changingText(details.coins)}。`,
      ),
      art(
        "meihua",
        meihuaName,
        `梅花按问题字数与${branch}时起得「${meihuaName}」，动在${moving}爻。卦意：${details.meihua.hexagram.gist}。`,
      ),
      art(
        "astro",
        details.sunSign.name,
        `目标日期 ${details.targetDate}，太阳落在${details.sunSign.name}（${details.sunSign.element}象）。示例不计算行运，只标出这一天的太阳星座。`,
      ),
      art(
        "tarot",
        details.tarot.name,
        `${details.tarot.numeral} ${details.tarot.name}（${details.tarot.catName}）${facing}。牌意：${meaning}。`,
      ),
    ],
    poem: [...details.lot.poem],
    advice: `先做一件和「${subject}」有关的小事。${DEMO_LABEL}，${DEMO_VERSION}。`,
    lucky: { color: luck.color, direction: luck.direction, hour: `${branch}时` },
  };
  const valid = validateReading(reading);
  if (!valid) throw new Error("demo reading failed validation");
  return valid;
}
