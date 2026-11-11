import {
  ApiError,
  errorResponse,
  parseOracleInput,
  parseTestInput,
  readLimitedBody,
  readRequestJson,
  upstreamError,
} from "./contracts";
import { presetForBaseUrl } from "../providers";
import { oracleMessages } from "./prompt";
import { parseBaseUrl } from "./security";
import { encodeEvent, parseSse, readCompletionEvent } from "./sse";
import { callModel, requestLifetime, type Fetcher } from "./upstream";

export async function handleOracle(
  request: Request,
  fetcher?: Fetcher,
): Promise<Response> {
  const lifetime = requestLifetime(request.signal, 120_000);
  try {
    const input = parseOracleInput(
      await readRequestJson(request, lifetime.signal),
    );
    parseBaseUrl(input.config.baseUrl);
    const preset = presetForBaseUrl(input.config.baseUrl);
    const response = await callModel(input.config, "chat/completions", {
      fetcher,
      signal: lifetime.signal,
      body: {
        ...preset?.extraBody,
        model: input.config.model,
        messages: oracleMessages(input.question, input.draw, input.date),
        stream: true,
        max_tokens: 4096,
        ...(preset?.jsonMode ? { response_format: { type: "json_object" } } : {}),
      },
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw upstreamError(response.status);
    }
    if (!response.body)
      throw new ApiError(502, "模型没有返回内容，请稍后再试。");
    if (
      !response.headers
        .get("content-type")
        ?.toLowerCase()
        .includes("text/event-stream")
    ) {
      await response.body.cancel();
      throw new ApiError(
        502,
        "该模型接口未返回流式回复，请检查是否支持 Chat Completions 流式协议。",
      );
    }

    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let outputSize = 0;
        let sawDone = false;
        let finishReason: string | undefined;
        try {
          for await (const event of parseSse(response.body!)) {
            if (cancelled) break;
            const delta = readCompletionEvent(event);
            if (delta.content) {
              outputSize += delta.content.length;
              if (outputSize > 100_000)
                throw new ApiError(502, "模型回复过长，本次解读已停止。");
              controller.enqueue(
                encodeEvent("delta", { content: delta.content }),
              );
            }
            if (delta.finishReason) finishReason = delta.finishReason;
            if (delta.done) {
              sawDone = true;
              break;
            }
          }
          if (!cancelled) {
            if (!outputSize)
              throw new ApiError(
                502,
                "猫咪没有收到可显示的回复，请检查模型设置后再试。",
              );
            if (!sawDone && !finishReason)
              throw new ApiError(
                502,
                "模型连接中途断开，已收到的内容仍可阅读，请稍后重试。",
              );
            controller.enqueue(
              encodeEvent("done", { finishReason: finishReason ?? "stop" }),
            );
          }
        } catch (error) {
          if (!cancelled) {
            controller.enqueue(
              encodeEvent("error", {
                message:
                  error instanceof ApiError
                    ? error.message
                    : lifetime.signal.aborted
                      ? "等待模型回复超时或连接已中断，已收到的内容仍可阅读。"
                      : "模型连接中途断开，已收到的内容仍可阅读，请稍后重试。",
              }),
            );
          }
        } finally {
          lifetime.cleanup();
          lifetime.abort();
          if (!cancelled) controller.close();
        }
      },
      cancel() {
        cancelled = true;
        lifetime.abort();
        lifetime.cleanup();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-store, no-transform",
        "X-Accel-Buffering": "no",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    lifetime.cleanup();
    lifetime.abort();
    return errorResponse(error);
  }
}

export async function handleModelTest(
  request: Request,
  fetcher?: Fetcher,
): Promise<Response> {
  const lifetime = requestLifetime(request.signal, 15_000);
  try {
    const config = parseTestInput(
      await readRequestJson(request, lifetime.signal),
    );
    const response = await callModel(config, "models", {
      fetcher,
      signal: lifetime.signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 404 || response.status === 405) {
        throw new ApiError(
          422,
          "该服务未提供兼容的 /models 列表接口，暂时无法测试连接。请核对服务文档后再发起占卜。",
        );
      }
      throw upstreamError(response.status);
    }
    const raw = await readLimitedBody(response.body, 256_000, lifetime.signal);
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new ApiError(502, "模型服务返回的列表格式不受支持。");
    }
    const rows =
      data && typeof data === "object" && "data" in data
        ? (data as { data: unknown }).data
        : undefined;
    if (!Array.isArray(rows))
      throw new ApiError(502, "模型服务返回的列表格式不受支持。");
    const models = rows.flatMap((row) =>
      row && typeof row === "object" && typeof row.id === "string"
        ? [row.id]
        : [],
    );
    const modelFound = !!config.model && models.includes(config.model);
    return Response.json(
      {
        ok: true,
        modelFound,
        message: !config.model
          ? `连接成功，找到 ${models.length} 个模型，请选择一个。`
          : modelFound
            ? "连接成功，当前模型可用。"
            : "连接成功，但列表里没有这个模型名称；部分服务（如推理接入点）不会列出，可直接试一卦。",
        models: models.slice(0, 300),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  } finally {
    lifetime.cleanup();
    lifetime.abort();
  }
}
