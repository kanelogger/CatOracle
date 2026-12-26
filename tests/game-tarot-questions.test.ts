import { describe, expect, it } from "vitest";
import { forChosenDay, hosts } from "../src/components/game/hosts";
import { explain, tarotMeaning } from "../src/lib/game/explain";
import { TAROT } from "../src/lib/ritual/tarot";

const moon = hosts.tarot;
const prompts = [...moon.examples, ...moon.pets.flatMap(pet => pet.examples)];
const topics = [
  /消息|联系|回复|发|问候|在吗/, /桃花/, /喜欢/, /冷场|接话|聊天停下来|话题/,
  /道歉/, /独处/, /表白/, /活动|书店|聚会|朋友|兴趣小组/, /相亲/,
];

describe("月见的九个问题", () => {
  it("只留一道主动联系题和一道猜心意题，三次摸头各有新情境", () => {
    expect(moon.examples).toHaveLength(3);
    expect(moon.pets.map(pet => pet.examples.length)).toEqual([2, 2, 2]);
    expect(prompts.filter(s => /联系|发消息/.test(s))).toHaveLength(1);
    expect(prompts.filter(s => s.includes("喜欢我"))).toHaveLength(1);
    expect(prompts.map(s => s.match(/冷场|道歉|独处|表白|哪里|相亲/)?.[0]).slice(3))
      .toEqual(["冷场", "道歉", "独处", "表白", "哪里", "相亲"]);
  });

  it.each(TAROT)("$name 正逆位和改日期后都能回应每个问题，练习不串题", ({ name, index }) => {
    for (const reversed of [false, true]) {
      const draw = { method: "tarot" as const, index, reversed };
      const clue = `「${name}」${reversed ? "逆位" : "正位"}。${tarotMeaning(index, reversed)}`;
      for (const questions of [prompts, prompts.map(forChosenDay)]) {
        const answers = questions.map((question, i) => {
          const parts = explain(question, draw).split("\n\n");
          expect(parts).toHaveLength(3);
          const [image, scene, action] = parts;
          // The contact reading keeps the original full meaning. In the
          // eight contextual scenes, the next paragraph interprets the card.
          expect(image).toBe(i === 0 ? clue : clue.split("。").slice(0, 2).join("。") + "。");
          expect(scene + action, question).toMatch(topics[i]);
          expect(scene + action).not.toMatch(/再读一遍「|undefined|注定|一定会|一定喜欢你/);
          expect(action.length).toBeGreaterThan(10);
          if (questions !== prompts) expect(scene + action).not.toMatch(/这周|这一周|今天|今晚|明早|明天/);
          return { scene, action };
        });
        expect(new Set(answers.map(a => a.scene)).size).toBe(9);
        expect(new Set(answers.map(a => a.action)).size).toBe(9);
      }
    }
  });

  it.each(prompts)("“%s”的后两段能区分 22 张牌的正逆位", question => {
    const advice = TAROT.flatMap(({ index }) => [false, true].map(reversed =>
      explain(question, { method: "tarot", index, reversed }).split("\n\n").slice(1).join("")));
    expect(new Set(advice).size).toBe(44);
  });

  it("同一张牌的不同方向指向不同的聊天方式", () => {
    const [chat, apology] = moon.pets[0].examples;
    const upright = { method: "tarot" as const, index: 14, reversed: false };
    const reversed = { ...upright, reversed: true };
    expect(explain(chat, upright).split("\n\n").slice(1).join("")).toMatch(/金杯.*接话.*分享/);
    expect(explain(chat, reversed).split("\n\n").slice(1).join("")).toMatch(/杯沿.*冷场.*改天再聊/);
    expect(explain(apology, reversed).split("\n\n")[2]).toMatch(/对不起.*不用现在回复/);
  });

  it("does not repeat the opening when the cat has a specific line to suggest", () => {
    const consult = (index: number, reversed: boolean, prompt: string) =>
      explain(prompt, { method: "tarot", index, reversed });
    const apology = consult(14, true, moon.pets[0].examples[1]);
    expect(apology).toContain("杯沿");
    expect(apology).not.toContain("杯子快满");
    expect(tarotMeaning(14, true)).toContain("杯子快满");
    const alone = consult(2, false, moon.pets[1].examples[0]);
    expect(alone.match(/卷轴上留着/g)).toHaveLength(1);
    expect(alone).toContain("我想一个人静静");
    const pause = consult(13, true, moon.pets[0].examples[0]);
    expect(pause).toMatch(/还想聊.*后来呢.*改天再聊/);
  });

  it("拒绝联系、拉黑和请求独处优先于开场白和道歉建议", () => {
    for (const { index } of TAROT) {
      for (const reversed of [false, true]) {
        const draw = { method: "tarot" as const, index, reversed };
        for (const prompt of prompts) {
          const answer = explain("对方说别再联系了。" + prompt, draw);
          expect(answer).toContain("不要再联系");
          expect(answer).not.toMatch(/试着问|想聊，就发|约你|开场白/);
        }
        expect(explain("她把我拉黑了，想发消息道歉。", draw)).toContain("别换账号");
        expect(explain("他说想一个人静静，我想道歉，该怎么开口？", draw)).toContain("先别发消息");
        expect(explain("发了三条消息都没回，怎么接话？", draw)).toMatch(/先别再发|先别追发/);
      }
    }
  });
});
