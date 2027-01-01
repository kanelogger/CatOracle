import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  computeCoinsElaborateLayout,
  computeCoinsSimpleLayout,
} from "../src/components/game/share-coins-canvas";
import {
  buildCoinsShareData,
  buildCoinsSimpleReading,
  COINS_JADE_SRC,
  COINS_SHARE_THEMES,
  extractXuanjiDialogue,
  formatChangingSummary,
  XUANJI_AVATAR_SRC,
} from "../src/lib/game/share-coins";
import { SILENT_QUESTION } from "../src/lib/game/silent";
import { HEXAGRAMS, TRIGRAMS, type CoinLine, type TrigramName } from "../src/lib/ritual/iching";
import type { Visit } from "../src/lib/game/visit";

const publicDir = path.resolve(process.cwd(), "public");
const TRIGRAM_NAMES: TrigramName[] = ["乾", "兑", "离", "震", "巽", "坎", "艮", "坤"];

function makeCoinsVisit(overrides: Partial<Visit> = {}): Visit {
  return {
    id: "test-coins-visit",
    question: "最近适合换工作吗？",
    date: "2027-01-01",
    createdAt: "2027-01-01T08:00:00.000Z",
    outcome: { method: "coins", lines: [7, 7, 7, 8, 8, 9] },
    content: "",
    modelName: "本地解卦",
    isDemo: true,
    ...overrides,
  };
}

function staticLinesFor(upper: TrigramName, lower: TrigramName): CoinLine[] {
  const bits = [...TRIGRAMS[lower].lines, ...TRIGRAMS[upper].lines];
  return bits.map((b) => (b === 1 ? 7 : 8)) as CoinLine[];
}

describe("Xuanji six-line coins share card assets and copy helpers", () => {
  it("provides one unique Han-lacquer plate for every trigram plus jade tablet and avatar", () => {
    const seen = new Set<string>();
    for (const trigram of TRIGRAM_NAMES) {
      const theme = COINS_SHARE_THEMES[trigram];
      expect(theme).toBeDefined();
      expect(seen.has(theme.bgSrc)).toBe(false);
      seen.add(theme.bgSrc);
      expect(theme.bgSrc.endsWith(".webp")).toBe(true);
      expect(existsSync(path.join(publicDir, theme.bgSrc))).toBe(true);
    }
    expect(existsSync(path.join(publicDir, XUANJI_AVATAR_SRC))).toBe(true);
    expect(existsSync(path.join(publicDir, COINS_JADE_SRC))).toBe(true);
  });

  it("builds valid share data across all 64 static hexagrams and changing-line modes", () => {
    for (const hex of HEXAGRAMS) {
      const lines = staticLinesFor(hex.upper, hex.lower);
      const data = buildCoinsShareData(
        makeCoinsVisit({ outcome: { method: "coins", lines } }),
        true,
      );
      expect(data).not.toBeNull();
      expect(data!.primary.number).toBe(hex.number);
      expect(data!.resulting).toBeUndefined();
      expect(data!.changingLabel).toBe("六爻皆静");
      expect(data!.theme.bgSrc).toBe(COINS_SHARE_THEMES[hex.upper].bgSrc);
      expect(data!.judgmentSummary.length).toBeGreaterThan(2);
      expect(data!.quote.length).toBeGreaterThan(3);
      expect(Array.from(data!.quote).length).toBeLessThanOrEqual(26);
      expect(/[。！？!?…]$/u.test(data!.quote)).toBe(true);
      expect(Array.from(data!.whisper).length).toBeLessThanOrEqual(44);
      expect(data!.simpleReading.length).toBeGreaterThan(3);
      expect(Array.from(data!.simpleReading).length).toBeLessThanOrEqual(72);
      expect(/[。！？!?…]$/u.test(data!.simpleReading)).toBe(true);
      expect(data!.filename.endsWith(".png")).toBe(true);
    }

    // 1 moving line: 山天大畜 → 地天泰 (上九动)
    const oneMove = buildCoinsShareData(
      makeCoinsVisit({ outcome: { method: "coins", lines: [7, 7, 7, 8, 8, 9] } }),
      true,
    )!;
    expect(oneMove.primaryName).toBe("山天大畜");
    expect(oneMove.resultingName).toBe("地天泰");
    expect(oneMove.changingLabel).toBe("上九动");
    expect(oneMove.hexPairTitle).toBe("山天大畜 → 地天泰");
    expect(oneMove.filename).toBe("上玄月-玄机-山天大畜-地天泰.png");

    // 2 moving lines
    const twoMove = buildCoinsShareData(
      makeCoinsVisit({ outcome: { method: "coins", lines: [9, 7, 7, 8, 8, 9] } }),
      true,
    )!;
    expect(twoMove.changingLabel).toBe("初九、上九动");

    // 3+ moving lines
    const manyMove = buildCoinsShareData(
      makeCoinsVisit({ outcome: { method: "coins", lines: [9, 6, 9, 8, 8, 7] } }),
      true,
    )!;
    expect(manyMove.changingLabel).toBe("3爻皆动");

    // All 6 moving lines on 乾 (用九) and 坤 (用六)
    const qianAll = buildCoinsShareData(
      makeCoinsVisit({ outcome: { method: "coins", lines: [9, 9, 9, 9, 9, 9] } }),
      true,
    )!;
    expect(qianAll.changingLabel).toBe("用九动");
    const kunAll = buildCoinsShareData(
      makeCoinsVisit({ outcome: { method: "coins", lines: [6, 6, 6, 6, 6, 6] } }),
      true,
    )!;
    expect(kunAll.changingLabel).toBe("用六动");

    expect(formatChangingSummary([])).toBe("六爻皆静");
  });

  it("extracts incisive Xuanji quotes for AI readings, silent mode, and deduplicates simple reading", () => {
    const aiVisit = makeCoinsVisit({
      isDemo: false,
      modelName: "TestModel",
      content:
        "你忍住没出手的这段日子，已经攒够了底气。\n\n急着表态反而露底牌，等对面先开条件再定进退。",
    });
    const dialogue = extractXuanjiDialogue(aiVisit);
    expect(dialogue.quote).toContain("底气");
    expect(dialogue.whisper.length).toBeGreaterThan(0);

    const silentData = buildCoinsShareData(
      makeCoinsVisit({ question: SILENT_QUESTION, isDemo: true, content: "" }),
      true,
    )!;
    expect(silentData.quote.length).toBeGreaterThan(4);
    expect(silentData.simpleReading.length).toBeGreaterThan(4);

    expect(
      buildCoinsSimpleReading("你已经攒够了底气。", "你已经攒够了底气。"),
    ).toBe("你已经攒够了底气。");
  });

  it("returns null for non-coins methods", () => {
    const tarotVisit: Visit = {
      ...makeCoinsVisit(),
      outcome: { method: "tarot", index: 18, reversed: false },
    };
    const lotVisit: Visit = {
      ...makeCoinsVisit(),
      outcome: { method: "lot", number: 1 },
    };
    expect(buildCoinsShareData(tarotVisit, true)).toBeNull();
    expect(buildCoinsShareData(lotVisit, true)).toBeNull();
  });

  it("solves elaborate coins layout strictly inside the Han octagon protecting bottom relief", () => {
    const cases = [
      { label: "compact", boxH: 124 },
      { label: "typical", boxH: 152 },
      { label: "dense", boxH: 180 },
    ];
    for (const c of cases) {
      for (const hasQuestion of [true, false]) {
        const layout = computeCoinsElaborateLayout({ hasQuestion, boxH: c.boxH });
        expect(layout.tabletW).toBe(300);
        expect(layout.tabletH).toBe(400);
        expect(Math.abs(layout.tabletW / layout.tabletH - 3 / 4)).toBeLessThan(0.01);
        expect(layout.boxY + c.boxH + layout.bottomMargin).toBe(960);
        expect(layout.bottomMargin).toBeGreaterThanOrEqual(148);
        expect(layout.tabletY).toBeGreaterThanOrEqual(hasQuestion ? 112 : 90);
        expect(layout.tabletY + layout.tabletH + layout.bezelPad).toBeLessThan(layout.bridgeY);
        expect(layout.bridgeY).toBeLessThan(layout.boxY);
        expect(layout.bridgeGap).toBeGreaterThanOrEqual(24);
      }
    }
  });

  it("solves simple coins layout rhythm exactly to 960px with strictly positive gaps and zero overlap", () => {
    const cases = [
      { label: "compact", readingBoxH: 112 },
      { label: "typical", readingBoxH: 146 },
      { label: "dense", readingBoxH: 180 },
      { label: "very-dense", readingBoxH: 224 },
    ];
    for (const c of cases) {
      for (const hasQuestion of [true, false]) {
        const layout = computeCoinsSimpleLayout({ hasQuestion, readingBoxH: c.readingBoxH });
        expect(layout.footerY + layout.footerH + layout.bottomMargin).toBe(960);
        expect(layout.gapTopTablet).toBeGreaterThan(0);
        expect(layout.gapTabletId).toBeGreaterThan(0);
        expect(layout.gapIdBox).toBeGreaterThan(0);
        expect(layout.gapBoxFooter).toBeGreaterThan(0);
        expect(layout.topEnd).toBeLessThan(layout.tabletY);
        expect(layout.tabletY + layout.tabletH).toBeLessThan(layout.identityY);
        expect(layout.identityY + layout.identityH).toBeLessThan(layout.readingBoxY);
        expect(layout.readingBoxY + layout.readingBoxH).toBeLessThan(layout.footerY);
        expect(layout.tabletH).toBeGreaterThanOrEqual(368);
        expect(layout.tabletH).toBeLessThanOrEqual(408);
        expect(Math.abs(layout.tabletW / layout.tabletH - 3 / 4)).toBeLessThan(0.01);
        expect(layout.tabletCenterY).toBeGreaterThan(250);
        expect(layout.tabletCenterY).toBeLessThan(360);
      }
    }
  });
});
