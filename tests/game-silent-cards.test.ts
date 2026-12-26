import { describe, expect, it } from "vitest";
import { cardNote } from "../src/lib/game/card-notes";
import { explain } from "../src/lib/game/explain";
import { SILENT_QUESTION } from "../src/lib/game/silent";
import { silentCard } from "../src/lib/game/silent-cards";
import { TAROT } from "../src/lib/ritual/tarot";

// A cue from each illustration for each orientation, in reading order.
const cues: Record<string, [RegExp, RegExp]> = {
  愚者: [/包袱/, /白狗|崖边/],
  魔术师: [/短杖|魔杖/, /工具/],
  女祭司: [/卷轴/, /帘子/],
  女皇: [/瀑布/, /麦田|星冠/],
  皇帝: [/猫王/, /王座/],
  教皇: [/钥匙|台阶/, /钥匙/],
  恋人: [/爪子/, /爪子/],
  战车: [/车/, /缰绳/],
  力量: [/白猫|下巴/, /大橘/],
  隐士: [/灯/, /雪山|灯/],
  命运之轮: [/金轮/, /轮心|轮子/],
  正义: [/秤盘/, /天平/],
  倒吊人: [/树枝/, /枝头|挂/],
  死神: [/太阳|白花/, /白马/],
  节制: [/金杯/, /杯/],
  恶魔: [/金链/, /金环/],
  高塔: [/闪电/, /裂缝/],
  星星: [/花/, /星光|紫花/],
  月亮: [/月影/, /月光|月影/],
  太阳: [/红旗/, /向日葵/],
  审判: [/号角/, /号角/],
  世界: [/月桂环/, /紫带/],
};

describe("月见的默念解读", () => {
  it.each(TAROT)("$name 的正逆位分别从画面引出一句自问和一个小动作", ({ index, name }) => {
    for (const reversed of [false, true]) {
      const [question, action] = silentCard(index, reversed);
      const pair = question + action;
      expect(question).toMatch(/^[^？?。！\n]+？$/u);
      expect(action).toMatch(/^[^？?\n]+。$/u);
      expect(action.replace(/[\p{P}\s]/gu, "").length).toBeGreaterThanOrEqual(11);
      expect(pair).toMatch(cues[name][reversed ? 1 : 0]);
      const image = cardNote(name, reversed).text.split("。")[0];
      expect(pair).not.toContain(image);
      expect(pair).not.toMatch(/正位|逆位|心中默念|读心|我猜你|你想问的是|说出来|告诉我|一定会|将会|注定/);
      const answer = explain(SILENT_QUESTION, { method: "tarot", index, reversed }).split("\n\n");
      expect(answer[0]).toContain(image);
      expect(answer.slice(1)).toEqual([question, action]);
    }
  });

  it("44 个结果的自问与行动各不重复", () => {
    const all = TAROT.flatMap(({ index }) => [silentCard(index, false), silentCard(index, true)]);
    expect(new Set(all.map(([question]) => question)).size).toBe(44);
    expect(new Set(all.map(([, action]) => action)).size).toBe(44);
  });

  it("月亮逆位让玩家自己分辨，保留心事", () => {
    const moon = TAROT.find(card => card.name === "月亮")!;
    const [question, action] = silentCard(moon.index, true);
    expect(question).toMatch(/画里|自己/);
    expect(action).toContain("确定");
  });

  it("不为不存在的牌生成解读", () => {
    for (const index of [-1, 1.5, TAROT.length]) expect(() => silentCard(index, false)).toThrow(RangeError);
  });
});
