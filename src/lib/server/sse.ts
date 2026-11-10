import { ApiError } from "./contracts";

export type ServerEvent = { event: string; data: string };

/** Handles CRLF, comments, multiline data and arbitrary UTF-8 transport chunks. */
export async function* parseSse(
  stream: ReadableStream<Uint8Array>,
): AsyncGenerator<ServerEvent> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let event = "message";
  let data: string[] = [];
  let eventSize = 0;

  function line(value: string): ServerEvent | undefined {
    if (value === "") {
      const result = data.length ? { event, data: data.join("\n") } : undefined;
      event = "message";
      data = [];
      eventSize = 0;
      return result;
    }
    if (value.startsWith(":")) return;
    const colon = value.indexOf(":");
    const field = colon < 0 ? value : value.slice(0, colon);
    let content = colon < 0 ? "" : value.slice(colon + 1);
    if (content.startsWith(" ")) content = content.slice(1);
    if (field === "event") event = content;
    if (field === "data") {
      eventSize += content.length;
      if (eventSize > 128_000)
        throw new ApiError(502, "模型返回了过大的数据片段，请稍后再试。");
      data.push(content);
    }
  }

  try {
    while (true) {
      const chunk = await reader.read();
      buffer += chunk.done
        ? decoder.decode()
        : decoder.decode(chunk.value, { stream: true });
      if (buffer.length > 256_000)
        throw new ApiError(502, "模型返回了过大的数据片段，请稍后再试。");
      let end: number;
      while ((end = buffer.indexOf("\n")) >= 0) {
        const raw = buffer.slice(0, end).replace(/\r$/u, "");
        buffer = buffer.slice(end + 1);
        const parsed = line(raw);
        if (parsed) yield parsed;
      }
      if (chunk.done) break;
    }
    if (buffer) {
      const parsed = line(buffer.replace(/\r$/u, ""));
      if (parsed) yield parsed;
    }
    const final = line("");
    if (final) yield final;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export type CompletionDelta = {
  content?: string;
  finishReason?: string;
  done?: boolean;
};

export function readCompletionEvent(event: ServerEvent): CompletionDelta {
  if (event.data.trim() === "[DONE]") return { done: true };
  let parsed: unknown;
  try {
    parsed = JSON.parse(event.data);
  } catch {
    throw new ApiError(502, "模型返回的数据格式不受支持，请检查兼容接口。");
  }
  if (!parsed || typeof parsed !== "object")
    throw new ApiError(502, "模型返回的数据格式不受支持，请检查兼容接口。");
  const payload = parsed as {
    error?: unknown;
    choices?: Array<{ delta?: { content?: unknown }; finish_reason?: unknown }>;
  };
  if (payload.error || event.event === "error")
    throw new ApiError(502, "模型在生成过程中返回错误，请稍后再试。");
  const choice = payload.choices?.[0];
  return {
    content:
      typeof choice?.delta?.content === "string"
        ? choice.delta.content
        : undefined,
    finishReason:
      typeof choice?.finish_reason === "string"
        ? choice.finish_reason
        : undefined,
  };
}

const encoder = new TextEncoder();
export function encodeEvent(
  event: "delta" | "done" | "error",
  data: object,
): Uint8Array {
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}
