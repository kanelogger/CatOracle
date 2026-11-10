import { ApiError } from "./contracts";
import { TRUSTED_MODEL_HOSTS } from "./providers";

export function parseBaseUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ApiError(400, "服务地址格式有误，请填写完整的 HTTPS 地址。");
  }
  if (
    url.protocol !== "https:" ||
    (url.port && url.port !== "443") ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new ApiError(
      400,
      "服务地址须为 HTTPS 地址，使用默认端口，且不含账号、查询参数或片段。",
    );
  }
  if (
    !(TRUSTED_MODEL_HOSTS as readonly string[]).includes(
      url.hostname.toLowerCase(),
    )
  ) {
    throw new ApiError(
      400,
      "此服务域名尚未获本站支持，请选择支持的服务，或联系部署者添加可信域名。",
    );
  }
  url.pathname = url.pathname.replace(/\/+$/u, "");
  return url;
}

export function upstreamUrl(
  baseUrl: string,
  resource: "chat/completions" | "models",
): URL {
  const url = parseBaseUrl(baseUrl);
  url.pathname = `${url.pathname.replace(/\/+$/u, "")}/${resource}`;
  return url;
}
