import { describe, expect, it, vi } from "vitest";
import { DEMO_DRAW as SAMPLE_DRAW } from "../src/lib/demo";
import { handleModelTest, handleOracle } from "../src/lib/server/handlers";
import { requestLifetime } from "../src/lib/server/upstream";

const config = {
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-flash",
  apiKey: "unit-test-secret",
};

function request(body: unknown, path = "oracle") {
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

describe("oracle proxy", () => {
  it("sends only required configuration, disables DeepSeek thinking, and emits safe SSE", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(completion("星星让猫咪先睡一觉。", "length"));
    const response = await handleOracle(
      request({ draw: SAMPLE_DRAW, question: "明天会怎样？", config }),
      fetcher,
    );
    const output = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(output).toContain(
      'event: delta\ndata: {"content":"星星让猫咪先睡一觉。"}',
    );
    expect(output).toContain('event: done\ndata: {"finishReason":"length"}');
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
      response_format: { type: "json_object" },
    });
    expect(body).not.toHaveProperty("tools");
    expect(body.messages[1].content).toContain("本次作法所得");
  });

  it("rejects a tampered draw before contacting the model", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const response = await handleOracle(
      request({ draw: { ...SAMPLE_DRAW, lot: 999 }, question: "好运？", config }),
      fetcher,
    );
    expect(response.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("omits DeepSeek-only options for another compatible provider", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(completion("喵。"));
    const response = await handleOracle(
      request({
        draw: SAMPLE_DRAW,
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
      const response = await handleOracle(
        request({ draw: SAMPLE_DRAW, question: "好运？", config }),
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
    const response = await handleOracle(
      request({
        draw: SAMPLE_DRAW,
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
    const response = await handleOracle(
      request({ draw: SAMPLE_DRAW, question: "好运？", config }),
      fetcher,
    );
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      error: expect.stringContaining("重定向"),
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][1]?.redirect).toBe("manual");
  });

  it("does not report an abruptly truncated stream as completed", async () => {
    const response = await handleOracle(
      request({ draw: SAMPLE_DRAW, question: "好运？", config }),
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(completion("只收到半句", "", false)),
    );
    const output = await response.text();
    expect(output).toContain("只收到半句");
    expect(output).toContain("event: error");
    expect(output).not.toContain("event: done");
  });

  it("reports empty responses as errors", async () => {
    const response = await handleOracle(
      request({ draw: SAMPLE_DRAW, question: "好运？", config }),
      vi.fn<typeof fetch>().mockResolvedValue(completion("")),
    );
    expect(await response.text()).toContain("event: error");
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
      request({ config }),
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
      request({ config: { ...config, model: "" } }),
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
