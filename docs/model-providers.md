# 模型接入说明

CatOracle 使用 OpenAI 兼容的 Chat Completions。访客在「请神」页填写自己的 API Key；浏览器请求本站，由服务端转发到白名单内的模型服务。

共享预设在 [`src/lib/providers.ts`](../src/lib/providers.ts)；服务端主机名白名单由预设主机 + 环境变量 `EXTRA_MODEL_HOSTS` 生成（见 [`src/lib/server/providers.ts`](../src/lib/server/providers.ts)）。请求选项（是否 `json_object`、额外 body）按 **Base URL 的主机名** 匹配预设，不信任客户端传来的「服务商」标签。

## 内置预设

| 预设 | Base URL | JSON 模式 | 备注 |
| --- | --- | --- | --- |
| DeepSeek | `https://api.deepseek.com` | 是 | 默认；`extraBody` 关闭 thinking；建议 `deepseek-flash` |
| OpenAI | `https://api.openai.com/v1` | 是 | |
| OpenRouter | `https://openrouter.ai/api/v1` | 否 | |
| 硅基流动 | `https://api.siliconflow.cn/v1` | 否 | |
| 阿里云百炼 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | 否 | |
| Moonshot Kimi | `https://api.moonshot.cn/v1` | 否 | |
| 智谱 BigModel | `https://open.bigmodel.cn/api/paas/v4` | 否 | |
| 火山方舟 | `https://ark.cn-beijing.volces.com/api/v3` | 否 | 填方舟模型 ID / 推理接入点 |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | 否 | |
| 自定义 | 访客自填 | 否* | 主机名须已在白名单 |

\* 自定义地址若主机名碰巧等于某预设，仍会套用该预设的请求选项。

DeepSeek 计费与模型名以官方为准：[模型与价格](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)。

## 接口约定

Base URL 可含服务商要求的路径前缀（如 `/v1`），不要写到 `/chat/completions`。

| 操作 | 请求 | 预期 |
| --- | --- | --- |
| 问卦 | `POST /chat/completions` | `stream: true` 的 SSE，正文在 `choices[0].delta.content` |
| 获取模型列表 | `GET /models` | `data` 数组；用于设置页点选，缺模型 ID 时不强制失败 |

鉴权均为 `Authorization: Bearer …`。占卜请求会带上作法结果 `draw`；支持 JSON 模式的预设会加 `response_format: { type: "json_object" }`。

## 扩展白名单与新预设

1. **临时放行域名**：部署环境设置 `EXTRA_MODEL_HOSTS=api.example.com,other.example.com`（精确主机名，小写，逗号分隔）。
2. **做成正式预设**：在 `PROVIDER_PRESETS` 增加一项（`baseUrl`、`jsonMode`、`extraBody`、文档链接等），重新构建。主机名会自动进入白名单。

服务地址必须是 HTTPS、443 端口，不能带账号密码、query 或 hash。服务端不跟随上游重定向，也不做任意 URL 代理。不要改成「信任访客任意域名」或后缀/通配匹配。

## 密钥如何存放

| 情况 | 行为 |
| --- | --- |
| 默认 | Key 只在 React 内存；刷新后需重填 |
| 勾选「在本浏览器记住 Key」 | 写入 `localStorage` 的 `catoracle.keys.v1`（与配置列表分开） |
| 取消勾选或清空 | 删除该存储项中的对应 Key |

非密钥配置与最近 20 张签文在普通 `localStorage` 键里，签匣记录不含 Key。当前使用的配置保存在列表首位，刷新后仍选中它。服务端处理请求时会接触并转发 Key，请在自己信任的部署上使用。

## 费用与验收

调用费用按各服务商规则从访客账户扣除；聊天订阅不等于 API 额度。本仓库不预置真实 Key；自动化测试使用模拟响应。上线后请用自己的 Key 验收：连接、流式生成、中断、错误提示、JSON 签文解析。
