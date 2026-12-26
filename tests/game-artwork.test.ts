import { describe, expect, it } from "vitest";
import { evidence, explain, tarotMeaning } from "../src/lib/game/explain";
import { SILENT_QUESTION } from "../src/lib/game/silent";
import { TAROT_ARTWORK } from "../src/lib/ritual/artwork";
import { TAROT } from "../src/lib/ritual/tarot";

// Visual checks against the shipped paintings, not their reference images.
// Recheck the motif by eye if a painting is replaced under the same filename.
const paintings: [name: string, file: string, motif: RegExp][] = [
  ["愚者", "fool", /崖边.*包袱.*白狗.*仰头/],
  ["魔术师", "magician", /短杖.*四件工具/],
  ["女祭司", "high-priestess", /黑白.*柱子.*蓝袍.*卷轴/],
  ["女皇", "empress", /星冠.*脚边.*麦穗.*身后.*瀑布/],
  ["皇帝", "emperor", /石头王座.*山/],
  ["教皇", "hierophant", /两只小猫.*两把交叉的钥匙/],
  ["恋人", "lovers", /黑猫和白猫.*爪子.*碰/],
  ["战车", "chariot", /黑猫和白猫.*拉车.*灰猫.*缰绳/],
  ["力量", "strength", /白猫.*橘猫.*鼻梁.*下巴/],
  ["隐士", "hermit", /雪山.*提灯/],
  ["命运之轮", "wheel-of-fortune", /金轮.*橘猫.*上.*黑猫.*下/],
  ["正义", "justice", /橘白猫.*剑.*天平.*秤盘.*一样高/],
  ["倒吊人", "hanged-man", /倒挂.*树枝/],
  ["死神", "death", /黑猫骑士.*白花旗.*太阳.*柱子/],
  ["节制", "temperance", /白袍.*岸边.*水里.*金杯/],
  ["恶魔", "devil", /两只猫.*项圈.*松松.*金链/],
  ["高塔", "tower", /闪电.*塔顶.*王冠/],
  ["星星", "star", /白猫.*一壶水.*池里.*另一壶水.*岸上/],
  ["月亮", "moon", /猫爪.*月亮.*水里.*月影/],
  ["太阳", "sun", /橘猫.*白马.*向日葵.*红旗/],
  ["审判", "judgement", /号角.*船上.*两只猫.*莲花.*举爪/],
  ["世界", "world", /白猫.*月桂环.*跳舞.*紫色长带/],
];

describe("Moon's illustrated deck", () => {
  it("covers every card in the published order", () => {
    expect(TAROT.map(card => card.name)).toEqual(paintings.map(([name]) => name));
    expect(TAROT_ARTWORK).toHaveLength(paintings.length);
  });

  for (const [index, [name, file, motif]] of paintings.entries()) {
    it(`keeps the visible detail of ${name} in the atlas, silent reading and model evidence`, () => {
      const id = String(index).padStart(2, "0");
      expect(TAROT_ARTWORK[index].src).toBe(`/art/tarot/tarot-${id}-${file}.webp`);
      const image = tarotMeaning(index, false).split("。")[0] + "。";
      expect(image).toMatch(motif);
      for (const reversed of [false, true]) {
        const outcome = { method: "tarot", index, reversed } as const;
        const caption = `「${name}」${reversed ? "逆位" : "正位"}。${image}`;
        expect(tarotMeaning(index, reversed).startsWith(image)).toBe(true);
        expect(explain(SILENT_QUESTION, outcome).split("\n\n")[0]).toBe(caption);
        expect(evidence(outcome, true)).toContain(caption);
      }
    });
  }

  it("changes the interpretation without inventing a different reversed illustration", () => {
    expect(tarotMeaning(7, true)).not.toContain("两边的脚步乱了");
    const justice = tarotMeaning(11, true);
    expect(justice).toContain("心里的秤");
    expect(justice).not.toMatch(/灰猫|天平偏向|秤盘倾斜/);
    expect(tarotMeaning(14, true)).not.toMatch(/白猫|水倒得太快/);
    expect(tarotMeaning(15, true)).not.toContain("链子上的活扣");
    expect(tarotMeaning(21, true)).not.toContain("差一点才能合上");
  });
});
