import { CUSTOM_PROVIDER_ID, presetById } from "./providers";
import type { ModelConfig } from "./types";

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
const MAX_DATE_LENGTH = 80;
const MAX_STORED_LENGTH = 2_500_000;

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

function requestConfig(config: ModelConfig) {
  if (!config.apiKey.trim())
    throw new OracleClientError("请先在模型配置中填写 API Key。");
  if (!validBaseUrl(config.baseUrl)) {
    throw new OracleClientError("请检查模型服务地址。");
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

export async function testConnection(
  config: ModelConfig,
  signal?: AbortSignal,
): Promise<ConnectionResult> {
  const outgoingConfig = requestConfig(config);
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
