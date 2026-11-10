# CatOracle · 猫咪神谕

把一个问题交给猫咪，听它用五种术数的意象，认真地胡说八道。

CatOracle 是一个中文 AI 娱乐占卜站：综合紫微斗数、奇门遁甲、梅花易数、占星术和塔罗牌，生成一份猫咪口吻的解读。它不会搜索网络，也不声称具有真实预测能力；涉及投资等问题时，请把内容当作娱乐。

## 功能

- 输入问题与可选日期，流式阅读解读，也可随时停止。
- 访客自带 API Key，支持多份模型配置；默认使用 DeepSeek Flash。
- 无需密钥即可查看明确标注的预写演示。
- 最近 20 份解读保存在当前浏览器，支持回看、清空、复制和下载 Markdown。
- 适配桌面和手机；无需注册账户。

## 本地运行

需要 **Node.js 22.13.0 或更高版本**。

```bash
git clone https://github.com/kanelogger/CatOracle.git
cd CatOracle
npm ci
npm run dev
```

开发地址以终端输出为准，默认是 `http://localhost:5173`。打开「模型配置」，填写自己的 API Key，保存后即可提问。

```bash
npm run test
npm run typecheck
npm run build
npm run start
```

`start` 用于在本地预览构建后的 Worker，需要先完成 `build`。上述命令是运行与检查指南，不代表真实模型调用已经验收。

## 运行方式

源码采用 **Next.js App Router + TypeScript**。仓库默认的 `dev` / `build` / `start` 命令用于 GPT Sites 的 Vinext 兼容运行与 Cloudflare Worker 构建；`npm run build` 本身不会发布网站。

如果使用标准 Next.js 在自己的 Node.js 服务器部署：

```bash
# 本地开发
npm run dev:next

# 生产构建与启动
npm run build:next
npm run start:next
```

此项目需要服务端处理模型转发接口，不适用于纯静态导出。GPT Sites 发布属于单独的托管流程；当前目标是先进行私有站点测试，不代表已有公开部署。

## 模型与数据

默认配置对应 [DeepSeek 官方文档](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/) 中的 **DeepSeek V4.1 Flash**，接口模型名是 `deepseek-flash`，基础地址是 `https://api.deepseek.com`。API 按 token 使用量计费，填写 API Key 不等于接入聊天产品的订阅权益。

密钥只保留在当前页面的 React 内存中，刷新后需要重新填写。请求携带密钥经本站服务端转发到选定的模型服务；应用不保存或记录密钥。模型名称、服务地址等非密钥配置，以及最近 20 份占卜记录使用 `localStorage`，不会跨浏览器同步。下载的 Markdown 只包含问题、解读和娱乐说明，不包含配置或 API Key。

服务端仅允许预先列入可信清单的模型域名。兼容接口要求、地址配置和扩展方法见 [模型接入说明](docs/model-providers.md)。当前未提供真实 API Key，真实模型生成及其计费尚未验证；预写演示与模拟测试不能替代部署后的真实调用验收。

## 设计与开源

玩法受到 [猫咪塔罗](https://tarot.closeai.moe/) 启发，界面重新设计。当前猫咪 SVG 图标为项目自有占位素材，可在后续替换；仓库不包含参考站作者的插画。

沿用 [MIT License](LICENSE)。欢迎通过 Issue 或 Pull Request 改进交互、模型兼容性和猫咪的表达。
