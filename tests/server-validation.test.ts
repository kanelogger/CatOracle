import { describe, expect, it } from "vitest";
import { DEMO_DRAW as SAMPLE_DRAW } from "../src/lib/demo";
import {
  ApiError,
  parseOracleInput,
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

describe("request validation", () => {
  it("trims valid input and preserves an optional real calendar date", () => {
    expect(
      parseOracleInput({
        draw: SAMPLE_DRAW,
        question: " 明天适合去看猫吗？ ",
        date: "2028-02-29",
        config,
      }),
    ).toEqual({
      question: "明天适合去看猫吗？",
      date: "2028-02-29",
      draw: SAMPLE_DRAW,
      config,
    });
  });

  it.each(["2026-02-29", "2026-13-01", "明天"])(
    "rejects invalid date %s",
    (date) => {
      expect(() =>
        parseOracleInput({ draw: SAMPLE_DRAW, question: "猫咪今天开心吗？", date, config }),
      ).toThrow(ApiError);
    },
  );

  it.each(["", " ", "猫".repeat(1201)])(
    "rejects empty or oversized questions",
    (question) => {
      expect(() => parseOracleInput({ draw: SAMPLE_DRAW, question, config })).toThrow(ApiError);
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
      new Request("https://cats.example/api/oracle", {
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

  it("enforces body limits even when Content-Length is missing", async () => {
    const request = new Request("https://cats.example/api/oracle", {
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
