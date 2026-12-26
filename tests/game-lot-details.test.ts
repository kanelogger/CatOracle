import { expect, it } from "vitest";
import { lotDetails, topics } from "../src/lib/game/lot-details";
import { LOTS } from "../src/lib/ritual/lots";

it("matches every numbered poem to four glosses, a story, and six topic readings", () => {
  expect(Object.keys(lotDetails).map(Number)).toEqual(LOTS.map(lot => lot.number));
  expect(topics).toEqual(["感情", "工作", "考试", "财运", "健康", "官司"]);
  for (const lot of LOTS) {
    const { plain, story, answers } = lotDetails[lot.number];
    expect(plain.length).toBe(lot.poem.length);
    expect(new Set(answers).size).toBe(topics.length);
    for (const line of [...plain, ...story, ...answers, lot.reading]) {
      expect(line.trim()).toBe(line);
      expect(line.length).toBeGreaterThan(1);
      expect(line).not.toMatch(/undefined|TODO|□|[籤詩總說問譯]/);
    }
  }
});

it("distinguishes accompanying stories from additional illustrations", () => {
  expect(lotDetails[7]).toMatchObject({ related: false, story: ["孟姜女送寒衣", expect.stringContaining("长城")] });
  expect(lotDetails[26]).toMatchObject({ related: true, story: ["望梅止渴", expect.stringContaining("曹操")] });
  expect(lotDetails[6].plain[0]).toContain("虎");
  expect(lotDetails[26].answers[topics.indexOf("工作")]).toContain("位置");
});
