import { describe, expect, it, vi } from "vitest";
import { handleConsult } from "../src/lib/game/consult";
import { handleModelTest } from "../src/lib/server/handlers";
import { requestLifetime } from "../src/lib/server/upstream";

const config = {
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-flash",
  apiKey: "unit-test-secret",
};

const outcome = { method: "lot", number: 24 };

function request(body: unknown, path = "consult") {
  return new Request(`https://cats.example/api/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://cats.example",
    },
    body: JSON.stringify(body),
  });
}

function completion(content: string, finishReason = "stop", done = true) {
  return new Response(
    `data: ${JSON.stringify({ choices: [{ delta: { content, reasoning_content: "do not leak" } }] })}\n\n` +
      (finishReason
        ? `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: finishReason }] })}\n\n`
        : "") +
      (done ? "data: [DONE]\n\n" : ""),
    { headers: { "Content-Type": "text/event-stream" } },
  );
}

describe("consultation proxy", () => {
  it("sends only required configuration, disables DeepSeek thinking, and emits safe NDJSON", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(completion("星星让猫咪先睡一觉。"));
    const response = await handleConsult(
      request({ outcome, question: "明天会怎样？", config }),
      fetcher,
    );
    const output = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("content-type")).toContain("application/x-ndjson");
    expect(output.trim().split("\n").map(row => JSON.parse(row))).toEqual([
      { content: "星星让猫咪先睡一觉。" },
      { done: true },
    ]);
    expect(output).not.toContain("do not leak");
    expect(output).not.toContain(config.apiKey);
    const [url, options] = fetcher.mock.calls[0];
    expect(String(url)).toBe("https://api.deepseek.com/chat/completions");
    expect(options).toMatchObject({
      method: "POST",
      redirect: "manual",
      cache: "no-store",
      credentials: "omit",
    });
    const body = JSON.parse(options?.body as string);
    expect(body).toMatchObject({
      model: "deepseek-flash",
      stream: true,
      thinking: { type: "disabled" },
    });
    expect(body).not.toHaveProperty("tools");
    expect(body).not.toHaveProperty("response_format");
    expect(body.messages[0].content).toContain("第 24 签");
    expect(JSON.parse(body.messages[1].content)).toEqual({ question: "明天会怎样？" });
  });

  it("rejects an invalid lot before contacting the model", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const response = await handleConsult(
      request({ outcome: { ...outcome, number: 999 }, question: "好运？", config }),
      fetcher,
    );
    expect(response.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("omits DeepSeek-only options for another compatible provider", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(completion("喵。"));
    const response = await handleConsult(
      request({
        outcome,
        question: "好运？",
        config: {
          ...config,
          baseUrl: "https://openrouter.ai/api/v1"
        },
      }),
      fetcher,
    );
    await response.text();
    const body = JSON.parse(fetcher.mock.calls[0][1]?.body as string);
    expect(body).not.toHaveProperty("thinking");
    expect(body).not.toHaveProperty("response_format");
  });

  it.each([401, 402, 429, 500])(
    "returns a redacted friendly error for upstream %s",
    async (status) => {
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response(`private vendor message: ${config.apiKey}`, { status }),
        );
      const response = await handleConsult(
        request({ outcome, question: "好运？", config }),
        fetcher,
      );
      expect(response.status).toBe(status === 500 ? 502 : status);
      const body = await response.text();
      expect(body).not.toContain(config.apiKey);
      expect(body).not.toContain("private vendor");
      expect(JSON.parse(body).error).toBeTruthy();
    },
  );

  it("rejects an unapproved destination before sending the key", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const response = await handleConsult(
      request({
        outcome,
        question: "好运？",
        config: { ...config, baseUrl: "https://169.254.169.254" },
      }),
      fetcher,
    );
    expect(response.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects redirects without forwarding credentials to the Location target", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(null, {
        status: 307,
        headers: { Location: "https://untrusted.example/steal" },
      }),
    );
    const response = await handleConsult(
      request({ outcome, question: "好运？", config }),
      fetcher,
    );
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      error: expect.stringContaining("重定向"),
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][1]?.redirect).toBe("manual");
  });

  it.each([
    ["abrupt EOF", "", false, "提前结束"],
    ["token limit", "length", true, "提前停笔"],
  ] as const)("keeps partial text without reporting success on %s", async (_, reason, done, error) => {
    const response = await handleConsult(
      request({ outcome, question: "好运？", config }),
      vi.fn<typeof fetch>().mockResolvedValue(completion("只收到半句", reason, done)),
    );
    expect((await response.text()).trim().split("\n").map(row => JSON.parse(row))).toEqual([
      { content: "只收到半句" },
      { error: expect.stringContaining(error) },
    ]);
  });

  it("reports empty responses as errors", async () => {
    const response = await handleConsult(
      request({ outcome, question: "好运？", config }),
      vi.fn<typeof fetch>().mockResolvedValue(completion("")),
    );
    expect(await response.json()).toEqual({ error: expect.stringContaining("没有收到可显示的解读") });
  });
});

describe("connection testing", () => {
  it("checks /models without generating paid tokens", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ data: [{ id: "deepseek-flash" }] }));
    const response = await handleModelTest(
      request({ config }, "models/test"),
      fetcher,
    );
    expect(await response.json()).toMatchObject({
      ok: true,
      models: ["deepseek-flash"],
    });
    const [url, options] = fetcher.mock.calls[0];
    expect(String(url)).toBe("https://api.deepseek.com/models");
    expect(options?.method).toBe("GET");
    expect(options?.body).toBeUndefined();
  });

  it("does not claim an unavailable model is ready", async () => {
    const response = await handleModelTest(
      request({ config }, "models/test"),
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(Response.json({ data: [{ id: "another-model" }] })),
    );
    expect(await response.json()).toMatchObject({
      ok: true,
      modelFound: false,
      models: ["another-model"],
      message: expect.stringContaining("没有这个模型"),
    });
  });

  it("lists models before a model is chosen", async () => {
    const response = await handleModelTest(
      request({ config: { ...config, model: "" } }, "models/test"),
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(Response.json({ data: [{ id: "a" }, { id: "b" }] })),
    );
    expect(await response.json()).toMatchObject({ ok: true, modelFound: false, models: ["a", "b"] });
  });
});

describe("request cancellation", () => {
  it("passes parent cancellation into the upstream lifetime", () => {
    const parent = new AbortController();
    const lifetime = requestLifetime(parent.signal, 120_000);
    parent.abort();
    expect(lifetime.signal.aborted).toBe(true);
    lifetime.cleanup();
  });

  it("stops a stalled upstream at its deadline", () => {
    vi.useFakeTimers();
    try {
      const lifetime = requestLifetime(new AbortController().signal, 100);
      vi.advanceTimersByTime(100);
      expect(lifetime.signal.aborted).toBe(true);
      expect(lifetime.signal.reason.name).toBe("TimeoutError");
      lifetime.cleanup();
    } finally {
      vi.useRealTimers();
    }
  });
});
