import { describe, expect, it } from "vitest";
import { explain } from "../src/lib/game/explain";
import { SILENT_QUESTION } from "../src/lib/game/silent";
import { silentLot } from "../src/lib/game/silent-lots";
import { LOTS } from "../src/lib/ritual/lots";

// One recognizable detail per printed slip, in numerical order, independent
// of the order used to group the poems by grade.
const details = [
  "拨云 纸船 阴晴 顺水 雷声 乌云 落叶 石缝 江面 秋凉",
  "一缕 北斗 弓弦 醒来 新袍 米仓 半开 东风 桃李 阴雨",
  "余温 铜铃 百尺 线团 重煎 金桂 归路 乌云 三条 细草",
  "霜重 街头 渡口 玉兔 灯花 各得半 火候 铃响 冷风 浅滩",
  "早市 冰面 猫爪 蒲团 纸鸢 枝头 瓜果 收网 一线 镜面",
  "铜钱 清风 观星镜 远山 灯油 钟声 嫩枝 柳堤 井水 懒腰",
  "钱袋 灯笼 石上 柴门 鱼骨 新靴 旧卷 靠岸 三遍 棋局",
  "竹影 秋扇 书信 扑空 成双 飞絮 逆水 巷口 灯灭 账目",
  "井底 慢写 墙头 虫鸣 雁阵 炉火 急雨 风筝 半山 空桶",
  "夜行 半雨 山泉 开门 镜中花 半边 宝镜 桥板 屋漏 隔岸",
].flatMap(row => row.split(" "));

describe("上上的默念解读", () => {
  it.each(LOTS)("第 $number 签保留原诗，自问里找得到签上的细节", ({ number, level, poem }) => {
    const parts = explain("  " + SILENT_QUESTION + " ", { method: "lot", number }).split("\n\n");
    expect(parts).toHaveLength(3);
    const [verse, question, action] = parts;
    expect(verse).toBe(`第 ${number} 签，${level}签。「${poem[0]}，${poem[1]}。${poem[2]}，${poem[3]}。」`);
    const detail = details[number - 1];
    expect(poem.some(line => line.includes(detail))).toBe(true);
    expect(question).toContain(detail);
    expect(question).toMatch(/^[^？?。！]+？$/u);
    expect(action).toMatch(/^[^？?]+。$/u);
    expect(action.replace(/[\p{P}\s]/gu, "").length).toBeGreaterThanOrEqual(11);
    expect(question + action).not.toMatch(/undefined|心中默念|读心|我猜你|你想问的是|告诉我|说出来|注定|一定会|预示|将会/);
  });

  it("一百支签的自问和行动分别不重复", () => {
    const readings = LOTS.map(lot => silentLot(lot.number));
    expect(readings).toHaveLength(100);
    expect(details).toHaveLength(readings.length);
    expect(new Set(readings.map(([question]) => question)).size).toBe(100);
    expect(new Set(readings.map(([, action]) => action)).size).toBe(100);
  });

  it("相似的风筝意象也要分清顺风和线快断时的做法", () => {
    expect(silentLot(45)[0]).toMatch(/放.*握得稳/);
    expect(silentLot(88)[0]).toContain("收回");
    expect(silentLot(88)[1]).toContain("两趟");
  });

  it("无效签号不能借用别支签的解读", () => {
    for (const number of [0, 1.5, LOTS.length + 1]) expect(() => silentLot(number)).toThrow(RangeError);
  });
});
