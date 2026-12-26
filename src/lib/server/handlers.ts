import {
  ApiError,
  errorResponse,
  parseTestInput,
  readLimitedBody,
  readRequestJson,
  upstreamError,
} from "./contracts";
import { callModel, requestLifetime, type Fetcher } from "./upstream";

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
