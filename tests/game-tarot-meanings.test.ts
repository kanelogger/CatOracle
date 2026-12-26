import { describe, expect, it } from "vitest";
import source from "../docs/art-reference/closeai/tarot-meanings.json";
import { atlasCards, baseMeaning, meaningKeywords } from "../src/lib/game/tarot-meanings";
import { TAROT } from "../src/lib/ritual/tarot";
import { evidence, explain } from "../src/lib/game/explain";

describe("月见的基础牌义", () => {
  it("图鉴逐字使用全部 78 张的正逆位原文，按唯一编号区分四组小牌", () => {
    expect(atlasCards).toHaveLength(78);
    const sides = new Set<string>();
    for (const [key, entry] of Object.entries(source)) {
      const card = atlasCards[Number(key)];
      expect(card.index).toBe(Number(key));
      expect(card.sourceName).toBe(entry.name_cn);
      expect(card.english).toBe(entry.name_en);
      for (const reversed of [false, true]) {
        const meaning = baseMeaning(card, reversed);
        expect(meaning).toBe(reversed ? entry.reversed_interpretation : entry.upright_interpretation);
        expect(meaning.length).toBeGreaterThan(100);
        const keywords = reversed ? entry.reversed_keywords : entry.upright_keywords;
        expect(meaningKeywords(card, reversed).split(" / ")).toEqual(keywords.split(/[,，]\s*/));
        sides.add(meaning);
      }
    }
    expect(sides.size).toBe(156);
  });

  it("抽牌保留原来的 22 张插画和牌名，异名也能对应到同一份解读", () => {
    expect(TAROT).toHaveLength(22);
    for (const card of TAROT) {
      expect(atlasCards[card.index]).toMatchObject({ name: card.name, english: card.english, numeral: card.numeral });
    }
    expect(atlasCards[3]).toMatchObject({ name: "女皇", sourceName: "皇后" });
    expect(atlasCards[9]).toMatchObject({ name: "隐士", sourceName: "隐者" });
    expect(atlasCards[16]).toMatchObject({ name: "高塔", sourceName: "塔" });
  });

  it("模型只参考抽中方向的基础牌义，牌义不混入本地示例回答", () => {
    for (const card of TAROT) {
      for (const reversed of [false, true]) {
        const outcome = { method: "tarot", index: card.index, reversed } as const;
        const reading = explain("今晚要主动联系对方吗？", outcome);
        expect(reading).not.toContain(baseMeaning(card, reversed));
        const source = evidence(outcome);
        expect(source).toContain(baseMeaning(card, reversed));
        expect(source).toContain(meaningKeywords(card, reversed));
        expect(source).not.toContain(baseMeaning(card, !reversed));
      }
    }
  });
});
