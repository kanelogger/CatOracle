import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  computeLotElaborateLayout,
  computeLotSimpleLayout,
} from "../src/components/game/share-lot-canvas";
import {
  buildLotShareData,
  buildLotSimpleReading,
  extractShangshangDialogue,
  LOT_SHARE_THEMES,
  LOT_SLIP_SRC,
  LOT_STICK_SRC,
  SHANGSHANG_AVATAR_SRC,
} from "../src/lib/game/share-lot";
import { SILENT_QUESTION } from "../src/lib/game/silent";
import { LOT_COUNT, lotByNumber, type LotLevel } from "../src/lib/ritual/lots";
import type { Visit } from "../src/lib/game/visit";

const publicDir = path.resolve(process.cwd(), "public");
const LEVELS: LotLevel[] = ["上上", "上", "中", "下", "下下"];

function makeLotVisit(overrides: Partial<Visit> = {}): Visit {
  return {
    id: "test-lot-visit",
    question: "这趟旅行会顺利吗？",
    date: "2027-01-01",
    createdAt: "2027-01-01T08:00:00.000Z",
    outcome: { method: "lot", number: 1 },
    content: "",
    modelName: "本地解签",
    isDemo: true,
    ...overrides,
  };
}

describe("Shangshang fortune-lot share card assets and copy helpers", () => {
  it("provides one unique Song-paper background plate for each of the 5 lot levels plus slip, stick, and avatar", () => {
    const seen = new Set<string>();
    for (const level of LEVELS) {
      const theme = LOT_SHARE_THEMES[level];
      expect(theme).toBeDefined();
      expect(seen.has(theme.bgSrc)).toBe(false);
      seen.add(theme.bgSrc);
      expect(theme.bgSrc.endsWith(".webp")).toBe(true);
      expect(existsSync(path.join(publicDir, theme.bgSrc))).toBe(true);
    }
    expect(existsSync(path.join(publicDir, SHANGSHANG_AVATAR_SRC))).toBe(true);
    expect(existsSync(path.join(publicDir, LOT_SLIP_SRC))).toBe(true);
    expect(existsSync(path.join(publicDir, LOT_STICK_SRC))).toBe(true);
  });

  it("builds valid share data across all 100 lots in local offline mode", () => {
    for (let number = 1; number <= LOT_COUNT; number++) {
      const lot = lotByNumber(number)!;
      const data = buildLotShareData(makeLotVisit({ outcome: { method: "lot", number } }), true);
      expect(data).not.toBeNull();
      expect(data!.inscription.length).toBeGreaterThanOrEqual(3);
      expect(data!.storyTitle.length).toBeGreaterThan(0);
      expect(data!.poemSummary).toContain(lot.poem[0]);
      expect(data!.quote.length).toBeGreaterThan(3);
      expect(Array.from(data!.quote).length).toBeLessThanOrEqual(26);
      expect(/[。！？!?…]$/u.test(data!.quote)).toBe(true);
      expect(Array.from(data!.whisper).length).toBeLessThanOrEqual(44);
      expect(data!.simpleReading.length).toBeGreaterThan(3);
      expect(Array.from(data!.simpleReading).length).toBeLessThanOrEqual(72);
      expect(/[。！？!?…]$/u.test(data!.simpleReading)).toBe(true);
      expect(data!.filename.endsWith(".png")).toBe(true);

      const coreQuote = data!.quote.replace(/[。！？!?…]+$/u, "");
      if (coreQuote.length >= 6) {
        const occurrences = data!.simpleReading.split(coreQuote).length - 1;
        expect(occurrences).toBeLessThanOrEqual(1);
      }
    }
  });

  it("never fabricates a grade for ungraded lots 43–46 and preserves real grades on others", () => {
    for (const number of [43, 44, 45, 46]) {
      const data = buildLotShareData(makeLotVisit({ outcome: { method: "lot", number } }), true)!;
      expect(data.gradeLabel).toBe("");
      expect(data.metaLine).not.toMatch(/[上中下大吉平]{1,2}签/u);
      expect(data.metaLine).toContain(data.inscription);
      expect(data.filename).not.toMatch(/-[上中下大吉平]{1,2}签\.png$/u);
    }

    const graded = buildLotShareData(makeLotVisit({ outcome: { method: "lot", number: 1 } }), true)!;
    expect(graded.gradeLabel).toBe("上上签");
    expect(graded.metaLine).toContain("上上签");
    expect(graded.filename).toBe("上玄月-上上-第壹签-上上签.png");
  });

  it("extracts direct Shangshang quotes for AI readings, local fallback, and silent questions", () => {
    const aiVisit = makeLotVisit({
      isDemo: false,
      modelName: "TestModel",
      content:
        "你问这趟出门顺不顺？这回天时地利正好凑齐了。\n\n行李提前收拾妥当，路上遇上顺心人也别太见外，放心去玩。",
    });
    const dialogue = extractShangshangDialogue(aiVisit);
    expect(dialogue.quote).toContain("天时地利正好凑齐了");
    expect(dialogue.whisper.length).toBeGreaterThan(0);

    const silentData = buildLotShareData(
      makeLotVisit({ question: SILENT_QUESTION, isDemo: true, content: "" }),
      true,
    )!;
    expect(silentData.quote.length).toBeGreaterThan(4);
    expect(silentData.simpleReading.length).toBeGreaterThan(4);

    // Ensure duplicate whisper/quote merges cleanly without echoing the same core text twice.
    expect(buildLotSimpleReading("这回天时地利都凑齐了。", "这回天时地利都凑齐了。")).toBe(
      "这回天时地利都凑齐了。",
    );
  });

  it("returns null for non-lot methods", () => {
    const tarotVisit: Visit = {
      ...makeLotVisit(),
      outcome: { method: "tarot", index: 18, reversed: false },
    };
    const coinsVisit: Visit = {
      ...makeLotVisit(),
      outcome: { method: "coins", lines: [7, 8, 7, 8, 7, 8] },
    };
    expect(buildLotShareData(tarotVisit, true)).toBeNull();
    expect(buildLotShareData(coinsVisit, true)).toBeNull();
  });

  it("solves elaborate lot layout rhythm exactly to 960px with zero overlap across densities", () => {
    const cases = [
      { label: "compact", boxH: 132 },
      { label: "typical", boxH: 162 },
      { label: "dense", boxH: 196 },
    ];
    for (const c of cases) {
      for (const hasQuestion of [true, false]) {
        const layout = computeLotElaborateLayout({ hasQuestion, boxH: c.boxH });
        expect(layout.slipW).toBe(328);
        expect(layout.slipH).toBe(492);
        expect(Math.abs(layout.slipW / layout.slipH - 2 / 3)).toBeLessThan(0.01);
        expect(layout.boxY + c.boxH + layout.bottomMargin).toBe(960);
        expect(layout.slipY).toBeGreaterThanOrEqual(hasQuestion ? 114 : 100);
        expect(layout.slipY + layout.slipH).toBeLessThan(layout.bridgeY);
        expect(layout.bridgeY).toBeLessThan(layout.boxY);
        expect(layout.bridgeGap).toBeGreaterThanOrEqual(32);
        expect(layout.bottomMargin).toBeGreaterThan(0);
      }
    }
  });

  it("solves simple lot layout rhythm exactly to 960px with strictly positive gaps and zero overlap", () => {
    const cases = [
      { label: "compact", readingBoxH: 112 },
      { label: "typical", readingBoxH: 146 },
      { label: "dense", readingBoxH: 180 },
      { label: "very-dense", readingBoxH: 224 },
    ];
    for (const c of cases) {
      for (const hasQuestion of [true, false]) {
        const layout = computeLotSimpleLayout({ hasQuestion, readingBoxH: c.readingBoxH });
        expect(layout.footerY + layout.footerH + layout.bottomMargin).toBe(960);
        expect(layout.gapTopSlip).toBeGreaterThan(0);
        expect(layout.gapSlipId).toBeGreaterThan(0);
        expect(layout.gapIdBox).toBeGreaterThan(0);
        expect(layout.gapBoxFooter).toBeGreaterThan(0);
        expect(layout.topEnd).toBeLessThan(layout.slipY);
        expect(layout.slipY + layout.slipH).toBeLessThan(layout.identityY);
        expect(layout.identityY + layout.identityH).toBeLessThan(layout.readingBoxY);
        expect(layout.readingBoxY + layout.readingBoxH).toBeLessThan(layout.footerY);
        expect(layout.slipH).toBeGreaterThanOrEqual(416);
        expect(layout.slipH).toBeLessThanOrEqual(456);
        expect(Math.abs(layout.slipW / layout.slipH - 2 / 3)).toBeLessThan(0.01);
        expect(layout.slipCenterY).toBeGreaterThan(280);
        expect(layout.slipCenterY).toBeLessThan(380);
      }
    }
  });
});
