import { afterEach, describe, expect, it, vi } from "vitest";
import { lotDetails, topics } from "../src/lib/game/lot-details";
import { LOTS } from "../src/lib/ritual/lots";
import { evidence } from "../src/lib/game/explain";
import { baseMeaning } from "../src/lib/game/tarot-meanings";
import { handleConsult } from "../src/lib/game/consult";
import type { Outcome } from "../src/lib/game/visit";

async function messages(outcome: Outcome, date?: string) {
  const config = { baseUrl: "https://api.deepseek.com", model: "deepseek-flash", apiKey: "test-prompt-key" };
  const request = new Request("https://cats.example/api/consult", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ config, question: "我明天的面试", outcome, date }),
  });
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(
    'data: {"choices":[{"delta":{"content":"喵"}}]}\n\ndata: [DONE]\n\n',
    { headers: { "Content-Type": "text/event-stream" } },
  ));
  const response = await handleConsult(request, fetcher);
  expect(response.status).toBe(200);
  await response.text();
  const body = JSON.parse(fetcher.mock.calls[0][1]?.body as string);
  expect(body).not.toHaveProperty("tools");
  expect(body).not.toHaveProperty("response_format");
  return body.messages;
}

describe("consultation prompt", () => {
  afterEach(() => { vi.useRealTimers(); });

  it.each([
    ["2026-11-10T15:59:59Z", "2026-11-10"],
    ["2026-11-10T16:00:00Z", "2026-11-11"],
    ["2026-12-31T16:00:00Z", "2027-01-01"],
  ])("defaults to the Shanghai calendar date for %s when no date is given", async (instant, expected) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(instant));
    const [system, user] = await messages({ method: "lot", number: 24 });
    expect(system.content).toContain(`今天是北京时间${expected}`);
    expect(JSON.parse(user.content)).toEqual({ question: "我明天的面试" });
  });

  it.each([
    [{ method: "lot", number: 24 }, "上上", "第 24 签，下下签"],
    [{ method: "lot", number: 1 }, "上上", "第 1 签，上上签"],
    [{ method: "coins", lines: [8, 8, 7, 8, 7, 7] }, "玄机", "风山渐"],
    [{ method: "tarot", index: 0, reversed: true }, "月见", "「愚者」逆位"],
  ] satisfies [Outcome, string, string][])("uses only the selected cat and result with the guest's chosen date (%s)", async (outcome, name, clue) => {
    const [system, user] = await messages(outcome, "2026-11-19");
    expect(system.role).toBe("system");
    expect(system.content).toContain("上玄月");
    expect(system.content).toContain("你是" + name);
    if (outcome.method === "coins") {
      expect(system.content).toContain("六爻皆静就只谈本卦");
      expect(system.content).toContain("给明确倾向");
      expect(system.content).toContain("本卦风山渐，六爻皆静。");
      expect(system.content).not.toMatch(/问事：|基础牌义：/);
    } else {
      expect(system.content).toContain("给明确倾向");
      expect(system.content).toContain("不用反问或布置任务收尾");
    }
    expect(system.content).toContain("客人选的日期是2026-11-19");
    expect(system.content).not.toContain("今天是北京时间");
    expect(system.content).toContain(clue);
    expect(user.role).toBe("user");
    expect(JSON.parse(user.content)).toEqual({ question: "我明天的面试", date: "2026-11-19" });
  });
});

describe("personal readings", () => {
  it.each(LOTS)("uses all and only the matching reference for lot $number", lot => {
    const text = evidence({ method: "lot", number: lot.number });
    const detail = lotDetails[lot.number];
    expect(text).toContain(lot.poem.join("，"));
    expect(text).toContain(lot.reading);
    for (const gloss of detail.plain) expect(text).toContain(gloss);
    expect(text).toContain((detail.related ? "借典" : "典故") + "「" + detail.story[0] + "」");
    expect(text).toContain(detail.story[1]);
    topics.forEach((topic, i) => expect(text).toContain(topic + "：" + detail.answers[i]));
    expect(text).not.toContain(LOTS[lot.number % LOTS.length].reading);
  });

  it("rebuilds the slip on the server, ignoring supplied notes", async () => {
    const outcome = { method: "lot", number: 26, answers: ["伪造材料"] } as const;
    const [system] = await messages(outcome);
    expect(system.content).toContain("工作：" + lotDetails[26].answers[1]);
    expect(system.content).not.toContain("伪造材料");
  });

  it("supplies the same tarot meaning as the result page, with only the drawn direction", async () => {
    const outcome = { method: "tarot", index: 18, reversed: true } as const;
    const [system] = await messages(outcome);
    expect(system.content).toContain(baseMeaning(outcome, true));
    expect(system.content).not.toContain(baseMeaning(outcome, false));
    expect(system.content).not.toContain("问事：");
  });
});

describe("六爻模型依据", () => {
  it("只采用实际动爻，忽略请求夹带的解释", async () => {
    const draw = { method: "coins" as const, lines: [7,8,7,8,9,8] as const, hint: "伪造材料" };
    const [system] = await messages({ ...draw, lines: [...draw.lines] });
    expect(system.content).toContain("本卦水火既济，1个变爻，之卦地火明夷");
    expect(system.content).toContain("九五：东邻杀牛");
    expect(system.content).toContain("明夷：利艰贞");
    expect(system.content).not.toMatch(/伪造材料|初九：|上六：|签诗|基础牌义/);
  });

  it("纯阳六爻全动时提供用九与坤卦", async () => {
    const [system] = await messages({ method: "coins", lines: [9,9,9,9,9,9] });
    expect(system.content).toContain("用九：见群龙无首");
    expect(system.content).toContain("之卦坤为地");
    expect(system.content).not.toContain("用六：");
  });
});
