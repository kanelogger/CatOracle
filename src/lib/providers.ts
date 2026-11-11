export interface ProviderPreset {
  id: string;
  name: string;
  /** OpenAI-compatible base URL; the app appends /chat/completions and /models. */
  baseUrl: string;
  /** Only model IDs confirmed in the provider's docs. Others come from the model list. */
  suggestedModels: string[];
  keyUrl: string;
  pricingUrl: string;
  /** Sends response_format: { type: "json_object" }. */
  jsonMode: boolean;
  extraBody?: Record<string, unknown>;
  note?: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: "deepseek",
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com",
    suggestedModels: ["deepseek-flash", "deepseek-v4-pro"],
    keyUrl: "https://platform.deepseek.com/api_keys",
    pricingUrl: "https://api-docs.deepseek.com/zh-cn/quick_start/pricing",
    jsonMode: true,
    extraBody: { thinking: { type: "disabled" } },
    note: "默认推荐。deepseek-flash 便宜快速，已关闭思考模式。",
  },
  {
    id: "openai",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    suggestedModels: [],
    keyUrl: "https://platform.openai.com/api-keys",
    pricingUrl: "https://openai.com/api/pricing/",
    jsonMode: true,
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    suggestedModels: [],
    keyUrl: "https://openrouter.ai/keys",
    pricingUrl: "https://openrouter.ai/models",
    jsonMode: false,
    note: "聚合多家模型，一把 Key 通用。",
  },
  {
    id: "siliconflow",
    name: "硅基流动",
    baseUrl: "https://api.siliconflow.cn/v1",
    suggestedModels: [],
    keyUrl: "https://cloud.siliconflow.cn/account/ak",
    pricingUrl: "https://siliconflow.cn/pricing",
    jsonMode: false,
  },
  {
    id: "dashscope",
    name: "阿里云百炼",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    suggestedModels: [],
    keyUrl: "https://bailian.console.aliyun.com/?apiKey=1",
    pricingUrl: "https://help.aliyun.com/zh/model-studio/models",
    jsonMode: false,
  },
  {
    id: "moonshot",
    name: "Moonshot Kimi",
    baseUrl: "https://api.moonshot.cn/v1",
    suggestedModels: [],
    keyUrl: "https://platform.moonshot.cn/console/api-keys",
    pricingUrl: "https://platform.moonshot.cn/docs/pricing/chat",
    jsonMode: false,
  },
  {
    id: "zhipu",
    name: "智谱 BigModel",
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    suggestedModels: [],
    keyUrl: "https://open.bigmodel.cn/usercenter/apikeys",
    pricingUrl: "https://open.bigmodel.cn/pricing",
    jsonMode: false,
  },
  {
    id: "volcengine",
    name: "火山方舟",
    baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    suggestedModels: [],
    keyUrl: "https://console.volcengine.com/ark/region:ark+cn-beijing/apiKey",
    pricingUrl: "https://www.volcengine.com/product/ark",
    jsonMode: false,
    note: "模型名称填写方舟控制台中的模型 ID 或推理接入点 ID。",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    suggestedModels: [],
    keyUrl: "https://aistudio.google.com/apikey",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    jsonMode: false,
  },
];

export const CUSTOM_PROVIDER_ID = "custom";

export function presetById(id: string): ProviderPreset | undefined {
  return PROVIDER_PRESETS.find((preset) => preset.id === id);
}

function hostOf(url: string): string | undefined {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return undefined;
  }
}

/** Matches by hostname so request options never depend on a client-supplied provider label. */
export function presetForBaseUrl(baseUrl: string): ProviderPreset | undefined {
  const host = hostOf(baseUrl);
  return host ? PROVIDER_PRESETS.find((preset) => hostOf(preset.baseUrl) === host) : undefined;
}

export function presetHosts(): string[] {
  return PROVIDER_PRESETS.flatMap((preset) => hostOf(preset.baseUrl) ?? []);
}
