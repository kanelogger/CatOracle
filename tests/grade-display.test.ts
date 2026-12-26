import { describe, expect, it } from "vitest";
import { evidence, explain } from "../src/lib/game/explain";
import { DAILY_QUESTION, SILENT_QUESTION } from "../src/lib/game/silent";
import { LOTS, lotInscription } from "../src/lib/ritual/lots";

describe("lot grade and poem", () => {
  it("writes each bamboo number in simplified uppercase Chinese", () => {
    expect(lotInscription(0)).toBe("");
    expect(lotInscription(2)).toBe("第贰签");
    expect(lotInscription(10)).toBe("第壹拾签");
    expect(lotInscription(13)).toBe("第壹拾叁签");
    expect(lotInscription(49)).toBe("第肆拾玖签");
    expect(lotInscription(60)).toBe("第陆拾签");
    expect(lotInscription(100)).toBe("第壹佰签");
    const labels = LOTS.map(lot => lotInscription(lot.number));
    expect(new Set(labels).size).toBe(LOTS.length);
    for (const label of labels) expect(label).toMatch(/^第[壹贰叁肆伍陆柒捌玖拾佰]{1,3}签$/);
  });

  it.each([DAILY_QUESTION, SILENT_QUESTION])("keeps each slip consistent for %s", (question) => {
    for (const lot of LOTS) {
      const outcome = { method: "lot" as const, number: lot.number };
      const heading = "第 " + lot.number + " 签" + (lot.grade ? "，" + lot.grade + "签" : "") + "。";
      const answer = explain(question, outcome);
      expect(answer).toBe(lot.reading);
      expect(evidence(outcome)).toContain(heading);
      for (const line of lot.poem) expect(evidence(outcome)).toContain(line);
    }
  });
});
