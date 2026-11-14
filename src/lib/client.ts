import { CUSTOM_PROVIDER_ID, presetById } from "./providers";
import { sanitizeReading } from "./reading-schema";
import { isDrawResult, normalizeDraw, type DrawResult } from "./ritual/draw";
import type { ModelConfig, Reading } from "./types";

export const DEFAULT_CONFIG: ModelConfig = {
  id: "deepseek-default",
  name: "DeepSeek Flash",
  provider: "deepseek",
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-flash",
  apiKey: "",
};

const MODELS_KEY = "catoracle.models.v1";
const KEYS_KEY = "catoracle.keys.v1";
const HISTORY_KEY = "catoracle.history.v1";
const MAX_QUESTION_LENGTH = 1_200;
const MAX_DATE_LENGTH = 80;
const MAX_CONTENT_LENGTH = 100_000;
const MAX_FRAME_LENGTH = 100_000;
const MAX_STORED_LENGTH = 2_500_000;

export interface StreamOracleOptions {
  question: string;
  date?: string;
  draw: DrawResult;
  config: ModelConfig;
  signal?: AbortSignal;
  onDelta: (content: string) => void;
}

export interface ConnectionResult {
  ok: true;
  message: string;
  modelFound: boolean;
  models?: string[];
}

class OracleClientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OracleClientError";
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown, max: number): value is string {
  return (
    typeof value === "string" && value.trim().length > 0 && value.length <= max
  );
}

/** A date the sign box can show again. ISO dates and short phrases both qualify. */
export function isStoredDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    [...value].length <= MAX_DATE_LENGTH &&
    !/[\u0000-\u001f\u007f]/.test(value)
  );
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.valueOf()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function validBaseUrl(value: unknown): value is string {
  if (!text(value, 2_048)) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

function safeMessage(value: unknown, apiKey: string, fallback: string): string {
  if (!text(value, 1_000)) return fallback;
  return (apiKey ? value.split(apiKey).join("[已隐藏密钥]") : value).slice(
    0,
    300,
  );
}

function requestConfig(config: ModelConfig, requireModel = true) {
  if (!config.apiKey.trim())
    throw new OracleClientError("请先在模型配置中填写 API Key。");
  if (!validBaseUrl(config.baseUrl) || (requireModel && !text(config.model, 200))) {
    throw new OracleClientError("请检查模型服务地址和模型名称。");
  }
  return {
    baseUrl: config.baseUrl.trim(),
    model: config.model.trim(),
    apiKey: config.apiKey.trim(),
  };
}

async function responseError(
  response: Response,
  apiKey: string,
): Promise<OracleClientError> {
  const fallback =
    response.status === 429
      ? "请求太频繁了，请稍等片刻再试。"
      : response.status === 401
        ? "API Key 未通过验证，请检查后重试。"
        : "模型服务暂时没有回应，请稍后重试。";
  try {
    const body: unknown = await response.json();
    return new OracleClientError(
      record(body) ? safeMessage(body.error, apiKey, fallback) : fallback,
    );
  } catch {
    return new OracleClientError(fallback);
  }
}

function rethrowRequestError(error: unknown): never {
  if (
    error instanceof OracleClientError ||
    (error instanceof Error && error.name === "AbortError")
  ) {
    throw error;
  }
  throw new OracleClientError("连接中断了，请检查网络后重试。");
}

/**
 * Old model bridge, kept for unit tests. The v0.5 page does not call it.
 * `/api/oracle` refuses before any provider is contacted.
 * The callback receives only new visible text, never model reasoning.
 */
export async function streamOracle({
  question,
  date,
  draw,
  config,
  signal,
  onDelta,
}: StreamOracleOptions): Promise<{ finishReason: string }> {
  if (!text(question, MAX_QUESTION_LENGTH)) {
    throw new OracleClientError(`请写下问题，最多 ${MAX_QUESTION_LENGTH} 字。`);
  }
  if (date && !validDate(date))
    throw new OracleClientError("请选择有效的日期。");
  const outgoingConfig = requestConfig(config);

  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    const response = await fetch("/api/oracle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: question.trim(),
        ...(date ? { date } : {}),
        draw,
        config: outgoingConfig,
      }),
      signal,
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!response.ok)
      throw await responseError(response, outgoingConfig.apiKey);
    if (
      !response.headers
        .get("content-type")
        ?.toLowerCase()
        .includes("text/event-stream") ||
      !response.body
    ) {
      throw new OracleClientError("服务返回了无法识别的内容，请稍后重试。");
    }

    reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let eventName = "message";
    let dataLines: string[] = [];
    let frameLength = 0;
    let contentLength = 0;
    let completion: { finishReason: string } | undefined;

    const dispatch = () => {
      if (!dataLines.length) {
        eventName = "message";
        frameLength = 0;
        return;
      }
      let payload: unknown;
      try {
        payload = JSON.parse(dataLines.join("\n"));
      } catch {
        throw new OracleClientError("解读数据不完整，请重新尝试。");
      }
      if (!record(payload))
        throw new OracleClientError("解读数据格式有误，请重新尝试。");
      if (eventName === "delta") {
        if (typeof payload.content !== "string")
          throw new OracleClientError("解读数据格式有误，请重新尝试。");
        contentLength += payload.content.length;
        if (contentLength > MAX_CONTENT_LENGTH)
          throw new OracleClientError("解读内容过长，已停止接收。");
        if (payload.content) onDelta(payload.content);
      } else if (eventName === "error") {
        throw new OracleClientError(
          safeMessage(
            payload.message,
            outgoingConfig.apiKey,
            "解读中断了，请稍后再试。",
          ),
        );
      } else if (eventName === "done") {
        if (!contentLength)
          throw new OracleClientError(
            "猫咪没有收到解读内容，请重试或换个模型。",
          );
        if (!text(payload.finishReason, 80))
          throw new OracleClientError("解读结束状态有误，请重试。");
        completion = { finishReason: payload.finishReason };
      }
      eventName = "message";
      dataLines = [];
      frameLength = 0;
    };

    const consume = (atEnd = false) => {
      while (!completion) {
        const index = buffer.search(/[\r\n]/);
        if (
          index < 0 ||
          (!atEnd && index === buffer.length - 1 && buffer[index] === "\r")
        )
          break;
        const line = buffer.slice(0, index);
        const separatorLength =
          buffer[index] === "\r" && buffer[index + 1] === "\n" ? 2 : 1;
        buffer = buffer.slice(index + separatorLength);
        if (!line) {
          dispatch();
          continue;
        }
        frameLength += line.length;
        if (frameLength > MAX_FRAME_LENGTH)
          throw new OracleClientError("解读数据过长，已停止接收。");
        if (line.startsWith(":")) continue;
        const colon = line.indexOf(":");
        const field = colon === -1 ? line : line.slice(0, colon);
        let value = colon === -1 ? "" : line.slice(colon + 1);
        if (value.startsWith(" ")) value = value.slice(1);
        if (field === "event") eventName = value;
        if (field === "data") dataLines.push(value);
      }
      if (buffer.length > MAX_FRAME_LENGTH)
        throw new OracleClientError("解读数据过长，已停止接收。");
    };

    while (!completion) {
      const chunk = await reader.read();
      buffer += chunk.done
        ? decoder.decode()
        : decoder.decode(chunk.value, { stream: true });
      consume(chunk.done);
      if (chunk.done) break;
    }
    if (!completion)
      throw new OracleClientError(
        "连接提前结束，解读尚未完成。可以保留已收到的内容，再重新尝试。",
      );
    return completion;
  } catch (error) {
    return rethrowRequestError(error);
  } finally {
    if (reader) {
      try {
        await reader.cancel();
      } catch {
        /* Already closed or aborted. */
      }
      reader.releaseLock();
    }
  }
}

/** Old model-list bridge. The v0.5 page does not call it, and `/api/models/test` refuses. */
export async function testConnection(
  config: ModelConfig,
  signal?: AbortSignal,
): Promise<ConnectionResult> {
  const outgoingConfig = requestConfig(config, false);
  try {
    const response = await fetch("/api/models/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config: outgoingConfig }),
      signal,
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!response.ok)
      throw await responseError(response, outgoingConfig.apiKey);
    const body: unknown = await response.json();
    if (!record(body) || body.ok !== true)
      throw new OracleClientError("模型连接测试未通过，请检查配置。");
    return {
      ok: true,
      message: safeMessage(
        body.message,
        outgoingConfig.apiKey,
        "连接成功，可以开始占卜。",
      ),
      modelFound: body.modelFound === true,
      ...(Array.isArray(body.models)
        ? {
            models: body.models
              .filter((value): value is string => text(value, 200))
              .slice(0, 300),
          }
        : {}),
    };
  } catch (error) {
    return rethrowRequestError(error);
  }
}

function storage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function readArray(key: string): unknown[] {
  try {
    const serialized = storage()?.getItem(key);
    if (!serialized || serialized.length > MAX_STORED_LENGTH) return [];
    const parsed: unknown = JSON.parse(serialized);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function modelFromStorage(value: unknown): ModelConfig | undefined {
  if (
    !record(value) ||
    !text(value.id, 80) ||
    !text(value.name, 100) ||
    !text(value.model, 200) ||
    !validBaseUrl(value.baseUrl) ||
    !text(value.provider, 40)
  )
    return undefined;
  const provider = presetById(value.provider) ? value.provider : CUSTOM_PROVIDER_ID;
  return {
    id: value.id,
    name: value.name,
    model: value.model,
    baseUrl: value.baseUrl,
    provider,
    apiKey: "",
    ...(value.rememberKey === true ? { rememberKey: true } : {}),
  };
}

function readingFromStorage(value: unknown): Reading | undefined {
  if (
    !record(value) ||
    !text(value.id, 100) ||
    !text(value.question, MAX_QUESTION_LENGTH) ||
    !text(value.content, MAX_CONTENT_LENGTH) ||
    !text(value.modelName, 200) ||
    !text(value.createdAt, 40) ||
    Number.isNaN(Date.parse(value.createdAt)) ||
    (value.date !== undefined && !isStoredDate(value.date))
  )
    return undefined;
  const result = value.result === undefined ? null : sanitizeReading(value.result);
  return {
    id: value.id,
    question: value.question,
    content: value.content,
    modelName: value.modelName,
    createdAt: new Date(value.createdAt).toISOString(),
    ...(value.date ? { date: value.date as string } : {}),
    ...(isDrawResult(value.draw) ? { draw: normalizeDraw(value.draw) } : {}),
    ...(result ? { result } : {}),
    ...(typeof value.isDemo === "boolean" ? { isDemo: value.isDemo } : {}),
    ...(typeof value.interrupted === "boolean"
      ? { interrupted: value.interrupted }
      : {}),
  };
}

function uniqueById<T extends { id: string }>(values: T[]): T[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    if (seen.has(value.id)) return false;
    seen.add(value.id);
    return true;
  });
}

function readKeys(): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(storage()?.getItem(KEYS_KEY) ?? "{}");
    if (!record(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] => text(entry[1], 4_096),
      ),
    );
  } catch {
    return {};
  }
}

export function loadModelConfigs(): ModelConfig[] {
  const keys = readKeys();
  const models = uniqueById(
    readArray(MODELS_KEY)
      .slice(0, 100)
      .map(modelFromStorage)
      .filter((value): value is ModelConfig => value !== undefined),
  )
    .slice(0, 12)
    .map((model) =>
      model.rememberKey && keys[model.id] ? { ...model, apiKey: keys[model.id] } : model,
    );
  return models.length ? models : [{ ...DEFAULT_CONFIG }];
}

/**
 * Deliberately reconstructs each stored object; spreading config would leak its key.
 * Keys live in a separate entry and only for configs that opted in with rememberKey.
 */
export function saveModelConfigs(configs: ModelConfig[]): boolean {
  try {
    const destination = storage();
    if (!destination) return false;
    const valid = uniqueById(
      configs
        .map(modelFromStorage)
        .filter((value): value is ModelConfig => value !== undefined),
    ).slice(0, 12);
    if (configs.length && !valid.length) return false;
    destination.setItem(
      MODELS_KEY,
      JSON.stringify(
        valid.map(({ id, name, provider, baseUrl, model, rememberKey }) => ({
          id,
          name,
          provider,
          baseUrl,
          model,
          ...(rememberKey ? { rememberKey } : {}),
        })),
      ),
    );
    const keys = Object.fromEntries(
      configs.flatMap((config) =>
        config.rememberKey && config.apiKey.trim()
          ? [[config.id, config.apiKey.trim()]]
          : [],
      ),
    );
    if (Object.keys(keys).length) destination.setItem(KEYS_KEY, JSON.stringify(keys));
    else destination.removeItem(KEYS_KEY);
    return true;
  } catch {
    return false;
  }
}

export function loadHistory(): Reading[] {
  return uniqueById(
    readArray(HISTORY_KEY)
      .slice(0, 100)
      .map(readingFromStorage)
      .filter((value): value is Reading => value !== undefined),
  ).slice(0, 20);
}

export function saveHistory(readings: Reading[]): boolean {
  try {
    const destination = storage();
    if (!destination) return false;
    const valid = uniqueById(
      readings
        .map(readingFromStorage)
        .filter((value): value is Reading => value !== undefined),
    ).slice(0, 20);
    if (readings.length > 0 && !valid.some((item) => item.id === readings[0]?.id)) return false;
    destination.setItem(HISTORY_KEY, JSON.stringify(valid));
    return true;
  } catch {
    return false;
  }
}

export function clearHistory(): boolean {
  try {
    const destination = storage();
    if (!destination) return false;
    destination.removeItem(HISTORY_KEY);
    return true;
  } catch {
    return false;
  }
}
