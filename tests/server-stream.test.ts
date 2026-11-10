import { describe, expect, it } from "vitest";
import { parseSse, readCompletionEvent } from "../src/lib/server/sse";

function bytesInParts(value: string, width = 2) {
  const bytes = new TextEncoder().encode(value);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let at = 0; at < bytes.length; at += width)
        controller.enqueue(bytes.slice(at, at + width));
      controller.close();
    },
  });
}

describe("SSE parser", () => {
  it("decodes split Chinese UTF-8, CRLF, comments and multiline data", async () => {
    const stream = bytesInParts(
      ': heartbeat\r\nevent: custom\r\ndata: {"text":\r\ndata: "喵咪"}\r\n\r\ndata: [DONE]\r\n\r\n',
    );
    const events = [];
    for await (const event of parseSse(stream)) events.push(event);
    expect(events).toEqual([
      { event: "custom", data: '{"text":\n"喵咪"}' },
      { event: "message", data: "[DONE]" },
    ]);
  });

  it("flushes a final event without a trailing separator", async () => {
    const events = [];
    for await (const event of parseSse(bytesInParts("data: [DONE]")))
      events.push(event);
    expect(events).toEqual([{ event: "message", data: "[DONE]" }]);
  });

  it("does not expose reasoning_content or upstream error details", () => {
    expect(
      readCompletionEvent({
        event: "message",
        data: JSON.stringify({
          choices: [
            {
              delta: { reasoning_content: "private reasoning", content: "喵" },
            },
          ],
        }),
      }),
    ).toEqual({ content: "喵", finishReason: undefined });
    expect(() =>
      readCompletionEvent({
        event: "error",
        data: JSON.stringify({
          error: { message: "secret-key in vendor message" },
        }),
      }),
    ).toThrow("模型在生成过程中返回错误");
  });

  it("preserves output truncation as a finish reason", () => {
    expect(
      readCompletionEvent({
        event: "message",
        data: JSON.stringify({
          choices: [{ delta: {}, finish_reason: "length" }],
        }),
      }),
    ).toEqual({ content: undefined, finishReason: "length" });
  });
});
