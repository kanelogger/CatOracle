import type { ModelConfig } from "../types";
import { isRecord, MAX_ANSWER, parseOutcome, validQuestion, type Visit } from "./visit";

class ConsultError extends Error {}

/** The browser receives one JSON row per visible text fragment and an explicit end marker. */
export async function streamVisit(
  visit: Visit,
  config: ModelConfig,
  signal: AbortSignal,
  onText: (full: string) => void,
): Promise<string> {
  const apiKey = config.apiKey.trim();
  const outcome = parseOutcome(visit.outcome);
  if (!apiKey || !config.model.trim()) throw new ConsultError("请先在「请神」填写模型名称和 API Key。");
  if (!validQuestion(visit.question) || !outcome) throw new ConsultError("问题或结果不完整，请重新试一次。");
  const fail = (message: unknown) =>
    new ConsultError(
      typeof message === "string" && message.length <= 300 && !message.includes(apiKey)
        ? message
        : "猫咪没有收到解读，请稍后再试。",
    );

  let reader: ReadableStreamDefaultReader<string> | undefined;
  try {
    signal.throwIfAborted();
    const response = await fetch("/api/consult", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: visit.question,
        date: visit.date,
        outcome,
        config: { apiKey, model: config.model.trim(), baseUrl: config.baseUrl.trim() },
      }),
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      signal,
    });
    if (!response.ok) {
      const problem: unknown = await response.json();
      throw fail(isRecord(problem) ? problem.error : undefined);
    }
    if (!response.body) throw fail(undefined);
    reader = response.body.pipeThrough(new TextDecoderStream(), { signal }).getReader();
    let buffer = "";
    let full = "";
    while (true) {
      const part = await reader.read();
      signal.throwIfAborted();
      if (part.done) throw new ConsultError("解读提前结束，已收到的部分仍可阅读。");
      buffer += part.value;
      let end: number;
      while ((end = buffer.indexOf("\n")) !== -1) {
        const row: unknown = JSON.parse(buffer.slice(0, end));
        buffer = buffer.slice(end + 1);
        if (!isRecord(row)) throw fail(undefined);
        if (row.error) throw fail(row.error);
        if (row.done === true) {
          if (!full.trim()) throw fail(undefined);
          return full;
        }
        if (typeof row.content !== "string" || full.length + row.content.length > MAX_ANSWER)
          throw fail(undefined);
        const start = Math.max(0, full.length - apiKey.length + 1);
        full += row.content;
        if (full.includes(apiKey, start)) throw fail(undefined);
        onText(full);
        signal.throwIfAborted();
      }
      if (buffer.length > MAX_ANSWER * 6 + 64) throw fail(undefined);
    }
  } catch (error) {
    if (signal.aborted) throw new DOMException("已停笔。", "AbortError");
    if (error instanceof ConsultError) throw error;
    throw new ConsultError("连接中断了，请检查网络后重试。");
  } finally {
    if (reader) {
      await reader.cancel().catch(() => undefined);
      reader.releaseLock();
    }
  }
}
