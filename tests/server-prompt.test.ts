import { afterEach, describe, expect, it, vi } from "vitest";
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
    [{ method: "lot", number: 24 }, "上上", "第 24 签，下签"],
    [{ method: "lot", number: 1 }, "上上", "第 1 签，上上签"],
    [{ method: "coins", lines: [8, 8, 7, 8, 7, 7] }, "玄机", "风山渐"],
    [{ method: "tarot", index: 0, reversed: true }, "月见", "「愚者」逆位"],
  ] satisfies [Outcome, string, string][])("uses only the selected cat and result with the guest's chosen date (%s)", async (outcome, name, clue) => {
    const [system, user] = await messages(outcome, "2026-11-19");
    expect(system.role).toBe("system");
    expect(system.content).toContain("上玄月");
    expect(system.content).toContain("你是" + name);
    expect(system.content).toContain("三段纯文本");
    expect(system.content).toContain("客人选的日期是2026-11-19");
    expect(system.content).not.toContain("今天是北京时间");
    expect(system.content).toContain(clue);
    expect(user.role).toBe("user");
    expect(JSON.parse(user.content)).toEqual({ question: "我明天的面试", date: "2026-11-19" });
  });
});
