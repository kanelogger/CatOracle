# 模型接入说明

CatOracle 使用 OpenAI 兼容的 Chat Completions 协议。访客在页面中填写自己的 API Key，浏览器向本站发起请求，再由服务端转发到可信模型服务。

## 默认 DeepSeek 配置

| 字段     | 值                           |
| -------- | ---------------------------- |
| 接口类型 | DeepSeek                     |
| 服务地址 | `https://api.deepseek.com`   |
| 模型名称 | `deepseek-flash`             |
| API Key  | 访客在模型服务商处获取的密钥 |

`deepseek-flash` 对应官方当前的 DeepSeek V4.1 Flash。模型展示名称与接口 ID 可能不同，填写时以服务商文档中的 API ID 为准。参考 [DeepSeek 首次调用 API](https://api-docs.deepseek.com/zh-cn/) 和 [模型与价格](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)。

DeepSeek 请求会显式关闭思考模式，以便更快返回娱乐解读；这一专属参数只会发送给 `api.deepseek.com`。应用没有配置联网搜索工具。

## 兼容接口约定

在「模型配置」中选择「OpenAI 兼容接口」，填写基础地址和模型 ID。基础地址可以包含服务商要求的路径前缀，例如 `/v1`，但不要填写完整的 `/chat/completions` 地址。

应用在基础地址后追加以下路径：

| 操作     | 请求                     | 预期响应                                                   |
| -------- | ------------------------ | ---------------------------------------------------------- |
| 开始占卜 | `POST /chat/completions` | `stream: true` 的 SSE，正文来自 `choices[0].delta.content` |
| 测试连接 | `GET /models`            | `data` 数组，其中包含当前配置的模型 ID                     |

两个请求均使用 `Authorization: Bearer …` 鉴权。「测试连接」只查询模型列表，不生成占卜内容；成功说明当前密钥能够查询到该模型，不代表生成请求已经完成验证。部分兼容服务不提供 `/models`，这时测试会明确提示限制，需根据该服务文档核实配置。

只提供其他协议的接口不能直接接入。流中断、密钥无效、余额不足、限流或输出达到长度上限时，页面会提示；已经收到的部分解读可以保留。

## 服务端可信域名

允许清单由部署者维护，定义在 [`src/lib/server/providers.ts`](../src/lib/server/providers.ts) 的 `TRUSTED_MODEL_HOSTS` 中：

| 服务       | 当前允许域名                                |
| ---------- | ------------------------------------------- |
| DeepSeek   | `api.deepseek.com`                          |
| OpenAI     | `api.openai.com`                            |
| OpenRouter | `openrouter.ai`                             |
| 硅基流动   | `api.siliconflow.cn`、`api.siliconflow.com` |
| 阿里云百炼 | `dashscope.aliyuncs.com`                    |
| Gemini     | `generativelanguage.googleapis.com`         |

域名被允许仅表示服务端可以访问它，不保证每个模型或路径都已联调。具体路径、模型 ID、账户权限及兼容协议须按相应服务商文档填写。

新增服务时，部署者应先核实域名归属和接口协议，再把**完整、精确的主机名**加入清单，并重新构建部署。不要把清单改为接受访客任意输入的域名、通配符或后缀匹配。

服务地址必须使用 HTTPS 和默认的 443 端口，不能包含账号密码、查询参数或 URL 片段。服务端不跟随上游重定向，也不提供访问本机、内网或任意公网地址的通用代理。

## 密钥与费用

- API Key 只保存在页面内存；刷新、关闭页面后需重新输入。应用不将其写入浏览器存储、占卜记录、下载文件或服务端日志。
- 非密钥模型配置与最近 20 份解读保存在当前站点的 `localStorage` 中。
- 服务端会在处理请求期间接触密钥，并将它转发给选定的服务商。使用者应在自己信任的部署上填写密钥。
- API 使用量按模型服务商规则扣费；聊天订阅或会员并不自动代表有 API 额度。

当前项目没有预置真实密钥，也尚未完成真实付费生成验证。自动化测试使用模拟响应，发布后仍需使用自己的密钥检查连接、生成、中断和错误提示。
