import { expect, it } from "vitest";
import { LOTS } from "../src/lib/ritual/lots";
import { explain } from "../src/lib/game/explain";
import { SILENT_QUESTION } from "../src/lib/game/silent";

it("keeps one short reading per seven-character slip for all question modes", () => {
  expect(new Set(LOTS.map(l => l.reading)).size).toBe(100);
  expect(LOTS[25]).toMatchObject({ grade: "下平", poem: ["上下传来事总虚","天边接得一封书","书中许我功名事","直待终身亦是无"] });
  expect(LOTS.filter(l => !l.grade).map(l => l.number)).toEqual([43,44,45,46]);
  for (const lot of LOTS) {
    for (const line of lot.poem) expect([...line]).toHaveLength(7);
    expect(lot.reading).toMatch(/^[^\n]{15,100}$/);
    const draw = { method: "lot" as const, number: lot.number };
    expect(explain(SILENT_QUESTION, draw)).toBe(explain("今天会顺利吗？", draw));
  }
});
