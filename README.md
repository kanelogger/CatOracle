# 喵玄子 CatOracle · 猫道士夜观星象

写下「谁、哪一天、问什么」，在浏览器里摇一支猫签、掷六次铜钱、翻一张塔罗，再请大模型用紫微斗数、奇门遁甲、梅花易数、占星术和塔罗牌的意象，写一张猫咪签文。

**仅供娱乐。** 不会搜索网络，也不声称能预测真实未来；涉及投资、医疗、法律等问题，请把内容当成脑洞。

## 灵感

```
不要搜索网络，使用你在模型训练中学习过的所有预测未来的能力，
包括紫微斗数、奇门遁甲、梅花易数、占星术、塔罗牌，
预测：{例如 黄仁勋在2026年11月19日的吉凶}。
```

玩法受到 [猫咪塔罗](https://tarot.closeai.moe/) 启发，界面、签文结构与素材均为本项目原创；参考站的插画与实现不会进本仓库。和参考站的主要差别：前端真随机完成「作法」，模型只负责解读；结果是结构化 JSON 签文卡片，并可导出分享图；模型用访客自备的按量计费 API Key，经本站服务端转发。

## 功能

- **问卦**：问题 + 可选日期；示例一键填入。
- **作法**：摇签筒 → 掷铜钱六次 → 翻塔罗；也可「一键作法」。签、卦、牌在按下起卦时已在浏览器生成。
- **签文**：吉凶印章、四句签诗、五术卡片、寄语；流式解析 JSON，解析失败时回退原文。
- **分享**：复制、下载 Markdown、导出分享图。
- **签匣**：最近 20 张签文保存在当前浏览器。
- **请神**：多份模型配置，预设多家 OpenAI 兼容服务；可选「在本浏览器记住 Key」。
- **演示签**：无需密钥可先看一张示例。

## 本地运行

需要 **Node.js 20.9+**（建议 22）。

```bash
git clone https://github.com/kanelogger/CatOracle.git
cd CatOracle
npm ci
npm run dev
```

浏览器打开终端提示的地址（默认 `http://localhost:3000`）。点「请神」，粘贴自己的 API Key，保存后即可问卦。

```bash
npm run test
npm run typecheck
npm run build
npm run start
```

## 部署

标准 **Next.js App Router**，需要 Node 服务端（`/api/oracle` 流式转发、`/api/models/test`）。不能纯静态导出。

- **Vercel / 同类平台**：连上仓库后按 Next.js 默认构建即可。
- **自有 Node 服务器**：`npm ci && npm run build && npm run start`，用反向代理暴露端口。

若要放行预设以外的模型域名，部署时设置环境变量 `EXTRA_MODEL_HOSTS`（逗号分隔的精确主机名）。说明见 [docs/model-providers.md](docs/model-providers.md)。

## 模型与费用

默认推荐 [DeepSeek](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/) 的 `deepseek-flash`（`https://api.deepseek.com`）。访客自备 Key，按各服务商 token 计费；聊天会员不等于 API 额度。

密钥默认只在页面内存；勾选「记住 Key」后写入单独的 `localStorage` 项 `catoracle.keys.v1`。请求经本站转发，本站不落库、不记日志式的密钥存档。详情与扩展预设见 [模型接入说明](docs/model-providers.md)。

## 设计与配图

视觉方向是「夜观星象」：深蓝夜空、金色星图、朱砂印章、宣纸签文。说明见 [DESIGN.md](DESIGN.md)、[PRODUCT.md](PRODUCT.md)。正式插画尚未绘制，占位 SVG 在 `src/components/art.tsx`，生成提示词见 [docs/art-prompts.md](docs/art-prompts.md)。

## 开源

[MIT License](LICENSE)。欢迎 Issue / PR：交互、模型兼容、签文文案、插画都欢迎。
