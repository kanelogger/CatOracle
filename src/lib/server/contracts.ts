import { isDrawResult, normalizeDraw, type DrawResult } from "../ritual/draw";

export type ModelConfig = {
  baseUrl: string;
  model: string;
  apiKey: string;
};

export type OracleInput = {
  question: string;
  date?: string;
  draw: DrawResult;
  config: ModelConfig;
};

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError(400, "请求格式有误，请刷新后再试。");
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, label: string, max: number): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError(400, `请填写${label}。`);
  }
  const result = value.trim();
  if (
    result.length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(result)
  ) {
    throw new ApiError(400, `${label}过长或包含不支持的字符。`);
  }
  return result;
}

export function parseConfig(value: unknown): ModelConfig {
  const config = object(value);
  const apiKey = text(config.apiKey, "API Key", 4096);
  if (/[^\x21-\x7e]/u.test(apiKey)) {
    throw new ApiError(400, "API Key 中不能包含空格、换行或中文。");
  }
  return {
    baseUrl: text(config.baseUrl, "服务地址", 500),
    model: text(config.model, "模型名称", 160),
    apiKey,
  };
}

export function parseOracleInput(value: unknown): OracleInput {
  const body = object(value);
  const question = text(body.question, "想问猫道士的事", 1200);
  if (!isDrawResult(body.draw)) {
    throw new ApiError(400, "作法结果有误，请重新摇签。");
  }
  let date: string | undefined;
  if (body.date !== undefined && body.date !== "") {
    if (
      typeof body.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/u.test(body.date)
    ) {
      throw new ApiError(400, "日期格式应为 YYYY-MM-DD。");
    }
    const parsed = new Date(`${body.date}T00:00:00Z`);
    if (
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== body.date
    ) {
      throw new ApiError(400, "请选择有效日期。");
    }
    date = body.date;
  }
  return {
    question,
    date,
    draw: normalizeDraw(body.draw),
    config: parseConfig(body.config),
  };
}

/** The model may still be blank: listing models is how visitors pick one. */
export function parseTestInput(value: unknown): ModelConfig {
  const config = object(object(value).config);
  const model = typeof config.model === "string" ? config.model.trim() : "";
  return {
    ...parseConfig({ ...config, model: model || "-" }),
    model: model ? text(model, "模型名称", 160) : "",
  };
}

export function validateRequestHeaders(request: Request): void {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    throw new ApiError(415, "请使用 JSON 格式提交请求。");
  }
  const origin = request.headers.get("origin");
  if (
    (origin && origin !== new URL(request.url).origin) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  ) {
    throw new ApiError(403, "此请求来源不受支持，请从本站页面重试。");
  }
}

export async function readLimitedBody(
  stream: ReadableStream<Uint8Array> | null,
  limit: number,
  signal?: AbortSignal,
): Promise<string> {
  if (!stream) return "";
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const abort = () => {
    void reader.cancel(signal?.reason).catch(() => undefined);
  };
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });
  let bytes = 0;
  let value = "";
  try {
    while (true) {
      if (signal?.aborted)
        throw signal.reason ?? new DOMException("Aborted", "AbortError");
      const chunk = await reader.read();
      if (signal?.aborted)
        throw signal.reason ?? new DOMException("Aborted", "AbortError");
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        throw new ApiError(413, "请求或响应内容过长，请缩短后重试。");
      }
      value += decoder.decode(chunk.value, { stream: true });
    }
    return value + decoder.decode();
  } finally {
    signal?.removeEventListener("abort", abort);
    reader.releaseLock();
  }
}

export async function readRequestJson(
  request: Request,
  signal: AbortSignal = request.signal,
): Promise<unknown> {
  validateRequestHeaders(request);
  const declared = Number(request.headers.get("content-length"));
  if (declared > 24_000)
    throw new ApiError(413, "请求内容过长，请缩短后重试。");
  const body = await readLimitedBody(request.body, 24_000, signal);
  try {
    return JSON.parse(body);
  } catch {
    throw new ApiError(400, "请求格式有误，请刷新后再试。");
  }
}

export function errorResponse(error: unknown): Response {
  const known = error instanceof ApiError;
  const aborted =
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError");
  return Response.json(
    {
      error: known
        ? error.message
        : aborted
          ? "等待模型回复超时，请稍后再试。"
          : "暂时无法连接模型服务，请检查配置后重试。",
    },
    {
      status: known ? error.status : aborted ? 504 : 502,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export function upstreamError(status: number): ApiError {
  const messages: Record<number, string> = {
    400: "模型服务未接受当前配置，请检查模型名称和服务地址。",
    401: "API Key 无效或已失效，请在模型设置中更新。",
    402: "模型服务余额不足，请前往服务商账户检查额度。",
    403: "此 API Key 无权调用该模型，请检查服务商权限。",
    404: "未找到模型或接口，请检查服务地址和模型名称。",
    429: "请求太频繁或额度已用尽，请稍后再试。",
  };
  return new ApiError(
    messages[status] ? status : 502,
    messages[status] ?? "模型服务暂时不可用，请稍后再试。",
  );
}
