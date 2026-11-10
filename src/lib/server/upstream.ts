import { ApiError, type ModelConfig } from "./contracts";
import { upstreamUrl } from "./security";

export type Fetcher = typeof fetch;

export function requestLifetime(parent: AbortSignal, timeoutMs: number) {
  const controller = new AbortController();
  const cancel = () => controller.abort(parent.reason);
  if (parent.aborted) cancel();
  else parent.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(
    () =>
      controller.abort(new DOMException("Request timed out", "TimeoutError")),
    timeoutMs,
  );
  return {
    signal: controller.signal,
    abort: () => controller.abort(),
    cleanup: () => {
      clearTimeout(timer);
      parent.removeEventListener("abort", cancel);
    },
  };
}

export async function callModel(
  config: ModelConfig,
  resource: "chat/completions" | "models",
  options: { signal: AbortSignal; body?: object; fetcher?: Fetcher },
): Promise<Response> {
  const url = upstreamUrl(config.baseUrl, resource);
  const response = await (options.fetcher ?? fetch)(url, {
    method: options.body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      ...(options.body
        ? { "Content-Type": "application/json", Accept: "text/event-stream" }
        : { Accept: "application/json" }),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    signal: options.signal,
    cache: "no-store",
    credentials: "omit",
    // Workerd supports manual, not error. Never follow a redirect carrying a key.
    redirect: "manual",
  });
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    throw new ApiError(
      502,
      "模型服务返回了重定向，请填写最终的 API 服务地址。",
    );
  }
  return response;
}
