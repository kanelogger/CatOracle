/**
 * Operator-owned outbound destinations. Add a hostname here only after reviewing
 * its ownership and API. Visitors cannot extend this list through their requests.
 * Exact hosts (not suffixes) keep this proxy from reaching arbitrary networks.
 */
export const TRUSTED_MODEL_HOSTS = [
  "api.deepseek.com",
  "api.openai.com",
  "openrouter.ai",
  "api.siliconflow.cn",
  "api.siliconflow.com",
  "dashscope.aliyuncs.com",
  "generativelanguage.googleapis.com",
] as const;

export const DEFAULT_MODEL_CONFIG = {
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-flash",
  provider: "deepseek",
} as const;
