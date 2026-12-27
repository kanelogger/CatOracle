import { describe, expect, it, vi } from "vitest";
import { handleConsult } from "../src/lib/game/consult";
import {
  ApiError,
  parseTestInput,
  readLimitedBody,
  readRequestJson,
  validateRequestHeaders,
} from "../src/lib/server/contracts";
import { parseBaseUrl, upstreamUrl } from "../src/lib/server/security";

const config = {
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-flash",
  apiKey: "test-key-for-unit-test",
};

function consultation(question: string, date?: string) {
  return new Request("https://cats.example/api/consult", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, date, config, outcome: { method: "lot", number: 24 } }),
  });
}

describe("request validation", () => {
  it("trims valid input and preserves an optional real calendar date", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(
      'data: {"choices":[{"delta":{"content":"好"}}]}\n\ndata: [DONE]\n\n',
      { headers: { "Content-Type": "text/event-stream" } },
    ));
    const response = await handleConsult(consultation(" 明天适合去看猫吗？ ", "2028-02-29"), fetcher);
    expect(response.status).toBe(200);
    await response.text();
    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toBe(config.baseUrl + "/chat/completions");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer " + config.apiKey);
    const sent = JSON.parse(init?.body as string);
    expect(sent.model).toBe(config.model);
    expect(sent.messages[0].content).toContain("第 24 签");
    expect(JSON.parse(sent.messages[1].content)).toEqual({
      question: "明天适合去看猫吗？",
      date: "2028-02-29",
    });
  });

  it.each(["2026-02-29", "2026-13-01", "明天"])(
    "rejects invalid date %s",
    async (date) => {
      const fetcher = vi.fn<typeof fetch>();
      const response = await handleConsult(consultation("猫咪今天开心吗？", date), fetcher);
      expect(response.status).toBe(400);
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it.each(["", " ", "猫".repeat(1201)])(
    "rejects empty or oversized questions",
    async (question) => {
      const fetcher = vi.fn<typeof fetch>();
      const response = await handleConsult(consultation(question), fetcher);
      expect(response.status).toBe(400);
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it("rejects keys with header injection without exposing the key", () => {
    try {
      parseTestInput({
        config: { ...config, apiKey: "private-secret\nX-Injected: true" },
      });
      throw new Error("must reject");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as Error).message).not.toContain("private-secret");
    }
  });

  it("allows same-origin JSON but blocks cross-site requests and non-JSON content", () => {
    const request = (headers: Record<string, string>) =>
      new Request("https://cats.example/api/consult", {
        method: "POST",
        headers,
      });
    expect(() =>
      validateRequestHeaders(
        request({
          "Content-Type": "application/json; charset=utf-8",
          Origin: "https://cats.example",
        }),
      ),
    ).not.toThrow();
    expect(() =>
      validateRequestHeaders(
        request({
          "Content-Type": "application/json",
          Origin: "https://evil.example",
        }),
      ),
    ).toThrow(ApiError);
    expect(() =>
      validateRequestHeaders(
        request({
          "Content-Type": "application/json",
          "Sec-Fetch-Site": "cross-site",
        }),
      ),
    ).toThrow(ApiError);
    expect(() =>
      validateRequestHeaders(request({ "Content-Type": "text/plain" })),
    ).toThrow(ApiError);
  });

  it.each(["127.0.0.1", "localhost"])("checks the original loopback host %s after URL normalization", hostname => {
    const host = hostname + ":3198";
    const validate = (origin: string, site = "same-origin") =>
      validateRequestHeaders(new Request("http://localhost:3198/api/consult", {
        method: "POST",
        headers: { host, origin, "content-type": "application/json", "sec-fetch-site": site },
      }));
    expect(() => validate("http://" + host)).not.toThrow();
    const alternate = hostname === "localhost" ? "127.0.0.1" : "localhost";
    for (const origin of [
      "http://" + alternate + ":3198", "http://" + hostname + ":3199", "https://" + host,
      "http://127.0.0.2:3198", "http://localhost.example:3198", "null",
    ]) expect(() => validate(origin)).toThrow(ApiError);
    expect(() => validate("http://" + host, "cross-site")).toThrow(ApiError);
  });

  it("accepts only the configured public origin behind a reverse proxy", () => {
    const site = "https://cat.kanelogger.com";
    vi.stubEnv("CATORACLE_PUBLIC_ORIGIN", site);
    try {
      const check = (origin: string, context = "same-origin") =>
        validateRequestHeaders(new Request("http://0.0.0.0:3000/api/consult", {
          headers: { "content-type": "application/json", origin, host: "evil.example",
            "x-forwarded-host": "evil.example", "sec-fetch-site": context },
        }));
      expect(() => check(site)).not.toThrow();
      for (const origin of ["https://evil.example", "http://0.0.0.0:3000", site + ".evil.example", "null"]) {
        expect(() => check(origin)).toThrow(ApiError);
      }
      expect(() => check(site, "cross-site")).toThrow(ApiError);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("does not use loopback or forwarded hosts to override a non-loopback request URL", () => {
    const origin = "http://127.0.0.1:3198";
    const request = new Request("http://cats.example:3198/api/models/test", {
      method: "POST",
      headers: { "content-type": "application/json", host: "127.0.0.1:3198", "x-forwarded-host": "127.0.0.1:3198", origin },
    });
    expect(() => validateRequestHeaders(request)).toThrow(ApiError);
  });

  it("enforces body limits even when Content-Length is missing", async () => {
    const request = new Request("https://cats.example/api/consult", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "x".repeat(25_000) }),
    });
    await expect(readRequestJson(request)).rejects.toMatchObject({
      status: 413,
    });
  });

  it("cancels a stalled request body at the request deadline", async () => {
    const controller = new AbortController();
    let cancelled = false;
    const stalled = new ReadableStream<Uint8Array>({
      cancel() {
        cancelled = true;
      },
    });
    const read = readLimitedBody(stalled, 24_000, controller.signal);
    controller.abort(new DOMException("deadline", "TimeoutError"));
    await expect(read).rejects.toMatchObject({ name: "TimeoutError" });
    expect(cancelled).toBe(true);
  });
});

describe("outbound URL allowlist", () => {
  it("supports a configured API prefix without adding a second version", () => {
    expect(
      upstreamUrl("https://api.deepseek.com/", "chat/completions").href,
    ).toBe("https://api.deepseek.com/chat/completions");
    expect(upstreamUrl("https://api.openai.com/v1/", "models").href).toBe(
      "https://api.openai.com/v1/models",
    );
    expect(
      upstreamUrl("https://openrouter.ai/api/v1", "chat/completions").href,
    ).toBe("https://openrouter.ai/api/v1/chat/completions");
  });

  it.each([
    "http://api.deepseek.com",
    "https://api.deepseek.com:8443",
    "https://secret@api.deepseek.com",
    "https://api.deepseek.com?api_key=secret",
    "https://api.deepseek.com#fragment",
    "https://localhost",
    "https://127.0.0.1",
    "https://2130706433",
    "https://[::1]",
    "https://169.254.169.254",
    "https://api.deepseek.com.evil.example",
    "https://api.deepseek.com.",
    "https://arbitrary-public.example",
  ])("rejects unsafe or unapproved destination %s", (url) => {
    expect(() => parseBaseUrl(url)).toThrow(ApiError);
  });
});
