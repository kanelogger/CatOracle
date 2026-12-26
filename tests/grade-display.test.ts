import { describe, expect, it } from "vitest";
import { evidence, explain } from "../src/lib/game/explain";
import { DAILY_QUESTION, SILENT_QUESTION } from "../src/lib/game/silent";
import { LOTS } from "../src/lib/ritual/lots";

describe("lot grade and poem", () => {
  it.each([DAILY_QUESTION, SILENT_QUESTION])("keeps each slip consistent for %s", (question) => {
    for (const lot of LOTS) {
      const outcome = { method: "lot" as const, number: lot.number };
      const heading = "第 " + lot.number + " 签，" + lot.level + "签。";
      const answer = explain(question, outcome);
      expect(answer.startsWith(heading)).toBe(true);
      expect(evidence(outcome)).toContain(heading);
      for (const line of lot.poem) expect(answer).toContain(line);
    }
  });
});
