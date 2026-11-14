import { describe, expect, it } from "vitest";
import { nextQuestionLengthMode, questionCodePoints } from "../src/components/question-field";

describe("question length mode", () => {
  it("counts code points and stays short through 24", () => {
    expect(questionCodePoints("明日面试")).toBe(4);
    expect(questionCodePoints("问".repeat(24))).toBe(24);
    expect(nextQuestionLengthMode("short", "问".repeat(23))).toBe("short");
    expect(nextQuestionLengthMode("short", "问".repeat(24))).toBe("short");
    expect(nextQuestionLengthMode("short", "问".repeat(25))).toBe("long");
  });

  it("stays long until the text is short again", () => {
    expect(nextQuestionLengthMode("long", "问".repeat(400))).toBe("long");
    expect(nextQuestionLengthMode("long", "问".repeat(13))).toBe("long");
    expect(nextQuestionLengthMode("long", "问".repeat(12))).toBe("short");
    expect(nextQuestionLengthMode("long", "明日面试")).toBe("short");
  });
});
