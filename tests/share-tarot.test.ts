import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  computeElaborateLayout,
  computeSimpleLayout,
} from "../src/components/game/share-tarot-canvas";
import {
  buildTarotShareData,
  extractYuejianDialogue,
  formatShareDate,
  formatShareQuestion,
  summarizeBaseMeaning,
  TAROT_SHARE_THEMES,
  YUEJIAN_AVATAR_SRC,
} from "../src/lib/game/share-tarot";
import { SILENT_QUESTION } from "../src/lib/game/silent";
import { TAROT } from "../src/lib/ritual/tarot";
import type { Visit } from "../src/lib/game/visit";

const publicDir = path.resolve(process.cwd(), "public");

function makeTarotVisit(overrides: Partial<Visit> = {}): Visit {
  return {
    id: "test-visit",
    question: "今晚要主动联系对方吗？",
    date: "2027-01-01",
    createdAt: "2027-01-01T08:00:00.000Z",
    outcome: { method: "tarot", index: 18, reversed: false },
    content: "",
    modelName: "本地牌义",
    isDemo: true,
    ...overrides,
  };
}

describe("Yuejian tarot share card assets and copy helpers", () => {
  it("provides one unique Mucha miniature background asset for every major arcana card and avatar", () => {
    expect(TAROT_SHARE_THEMES).toHaveLength(TAROT.length);
    const seen = new Set<string>();
    for (const [index, theme] of TAROT_SHARE_THEMES.entries()) {
      expect(seen.has(theme.bgSrc)).toBe(false);
      seen.add(theme.bgSrc);
      const id = String(index).padStart(2, "0");
      expect(theme.bgSrc.startsWith(`/art/share/tarot/bg-${id}-`)).toBe(true);
      expect(existsSync(path.join(publicDir, theme.bgSrc))).toBe(true);
    }
    expect(existsSync(path.join(publicDir, YUEJIAN_AVATAR_SRC))).toBe(true);
  });

  it("formats share dates and truncates long questions cleanly", () => {
    expect(formatShareDate({ date: "2027-01-01", createdAt: "2026-12-31T00:00:00.000Z" })).toBe("2027.01.01");
    expect(formatShareQuestion(makeTarotVisit())).toBe("2027.01.01 · 今晚要主动联系对方吗？");
    const longQ = makeTarotVisit({
      question: "我最近总在犹豫到底要不要主动跟对方说明自己的心意，但又担心说出来之后连朋友都没得做了",
    });
    const formatted = formatShareQuestion(longQ, 20);
    expect(formatted.endsWith("…")).toBe(true);
    expect(Array.from(formatted.replace("2027.01.01 · ", "")).length).toBeLessThanOrEqual(21);
    expect(formatShareQuestion(makeTarotVisit({ question: SILENT_QUESTION }))).toContain(SILENT_QUESTION);
  });

  it("summarizes base meaning concisely for every card in both orientations", () => {
    for (let index = 0; index < TAROT.length; index++) {
      for (const reversed of [false, true]) {
        const summary = summarizeBaseMeaning(index, reversed);
        expect(summary.length).toBeGreaterThan(4);
        expect(Array.from(summary).length).toBeLessThanOrEqual(36);
        expect(/[。！？!?…]$/u.test(summary)).toBe(true);
      }
    }
  });

  it("extracts a punchy quote and whisper for AI readings and local offline mode", () => {
    const aiVisit = makeTarotVisit({
      isDemo: false,
      modelName: "TestModel",
      content:
        "还没按下发送，就怕对方不回？这份担心像水里的倒影。\n\n想聊就发一句轻快的问候，别拿回复的快慢去量一个人的心意。",
    });
    const aiDialogue = extractYuejianDialogue(aiVisit);
    expect(aiDialogue.quote).toContain("别拿回复的快慢去量一个人的心意");
    expect(aiDialogue.whisper.length).toBeGreaterThan(0);

    const localVisit = makeTarotVisit({ isDemo: true, content: "" });
    const localDialogue = extractYuejianDialogue(localVisit);
    expect(localDialogue.quote.length).toBeGreaterThan(4);
    expect(Array.from(localDialogue.quote).length).toBeLessThanOrEqual(28);
    expect(Array.from(localDialogue.whisper).length).toBeLessThanOrEqual(46);

    const silentVisit = makeTarotVisit({ question: SILENT_QUESTION, isDemo: true, content: "" });
    const silentData = buildTarotShareData(silentVisit, true);
    expect(silentData).not.toBeNull();
    expect(silentData?.quote.length).toBeGreaterThan(4);
    expect(silentData?.filename).toBe("上玄月-月见-月亮-正位.png");
  });

  it("returns null for non-tarot methods", () => {
    const lotVisit: Visit = {
      ...makeTarotVisit(),
      outcome: { method: "lot", number: 1 },
    };
    expect(buildTarotShareData(lotVisit, true)).toBeNull();
  });

  it("builds a clean, non-duplicated simpleReading (<= 72 chars) for AI, local offline, and silent visits", () => {
    const aiVisit = makeTarotVisit({
      isDemo: false,
      modelName: "TestModel",
      content:
        "还没按下发送，就怕对方不回？这份担心像水里的倒影。\n\n想聊就发一句轻快的问候，别拿回复的快慢去量一个人的心意。",
    });
    const localVisit = makeTarotVisit({ isDemo: true, content: "" });
    const silentVisit = makeTarotVisit({ question: SILENT_QUESTION, isDemo: true, content: "" });

    for (const visit of [aiVisit, localVisit, silentVisit]) {
      const data = buildTarotShareData(visit, true);
      expect(data).not.toBeNull();
      const reading = data!.simpleReading;
      expect(reading.length).toBeGreaterThan(4);
      expect(Array.from(reading).length).toBeLessThanOrEqual(72);
      expect(/[。！？!?…]$/u.test(reading)).toBe(true);

      const coreQuote = data!.quote.replace(/[。！？!?…]+$/u, "");
      if (coreQuote.length >= 6) {
        const occurrences = reading.split(coreQuote).length - 1;
        expect(occurrences).toBeLessThanOrEqual(1);
      }
    }

    // AI visit merges whisper before quote seamlessly when within 72 chars.
    const aiData = buildTarotShareData(aiVisit, true)!;
    expect(aiData.simpleReading).toContain("这份担心像水里的倒影");
    expect(aiData.simpleReading).toContain("别拿回复的快慢去量一个人的心意");

    // Check across all 22 cards in both orientations (local offline mode).
    for (let index = 0; index < TAROT.length; index++) {
      for (const reversed of [false, true]) {
        const v = makeTarotVisit({ outcome: { method: "tarot", index, reversed } });
        const d = buildTarotShareData(v, true)!;
        expect(d.simpleReading.length).toBeGreaterThan(4);
        expect(Array.from(d.simpleReading).length).toBeLessThanOrEqual(72);
        expect(/[。！？!?…]$/u.test(d.simpleReading)).toBe(true);
      }
    }
  });

  it("solves elaborate layout rhythm exactly to 960px with zero overlap across densities", () => {
    const cases = [
      { label: "compact", boxH: 124, baseLineCount: 1 },
      { label: "typical", boxH: 142, baseLineCount: 1 },
      { label: "dense", boxH: 166, baseLineCount: 2 },
    ];
    for (const c of cases) {
      for (const hasQuestion of [true, false]) {
        const layout = computeElaborateLayout({
          hasQuestion,
          baseLineCount: c.baseLineCount,
          boxH: c.boxH,
        });
        expect(layout.cardW).toBe(356);
        expect(layout.cardH).toBe(534);
        expect(layout.cardX).toBe(182);
        expect(layout.boxY + c.boxH + layout.bottomMargin).toBe(960);
        expect(layout.bridgeGap).toBeGreaterThanOrEqual(24);
        expect(layout.bridgeGap).toBeLessThanOrEqual(40);
        expect(layout.bottomMargin).toBeGreaterThanOrEqual(24);
        expect(layout.cardY).toBeGreaterThanOrEqual(84);
        expect(layout.cardY).toBeLessThanOrEqual(122);
        expect(layout.identityBottom).toBeLessThan(layout.bridgeY);
        expect(layout.bridgeY).toBeLessThan(layout.boxY);
        expect(layout.cardY + layout.cardH).toBeLessThan(layout.titleY);
        expect(layout.titleY).toBeLessThan(layout.kwY);
        expect(layout.kwY).toBeLessThan(layout.sumY);
        expect(layout.sumY + Math.max(0, c.baseLineCount - 1) * 19).toBeLessThan(layout.identityBottom);
      }
    }
  });

  it("solves simple layout rhythm exactly to 960px with balanced positive gaps and zero overlap", () => {
    const cases = [
      { label: "compact", readingBoxH: 112 },
      { label: "typical", readingBoxH: 146 },
      { label: "dense", readingBoxH: 180 },
      { label: "very-dense", readingBoxH: 224 },
    ];
    for (const c of cases) {
      for (const hasQuestion of [true, false]) {
        const layout = computeSimpleLayout({ hasQuestion, readingBoxH: c.readingBoxH });
        expect(layout.footerY + layout.footerH + layout.bottomMargin).toBe(960);
        expect(layout.gapTopCard).toBeGreaterThan(0);
        expect(layout.gapCardId).toBeGreaterThan(0);
        expect(layout.gapIdBox).toBeGreaterThan(0);
        expect(layout.gapBoxFooter).toBeGreaterThan(0);
        expect(layout.topEnd).toBeLessThan(layout.cardY);
        expect(layout.cardY + layout.cardH).toBeLessThan(layout.identityY);
        expect(layout.identityY + layout.identityH).toBeLessThan(layout.readingBoxY);
        expect(layout.readingBoxY + layout.readingBoxH).toBeLessThan(layout.footerY);
        expect(layout.cardH).toBeGreaterThanOrEqual(416);
        expect(layout.cardH).toBeLessThanOrEqual(456);
        expect(Math.abs(layout.cardW / layout.cardH - 2 / 3)).toBeLessThan(0.01);
        expect(layout.cardCenterY).toBeGreaterThan(280);
        expect(layout.cardCenterY).toBeLessThan(380);
      }
    }
  });
});
