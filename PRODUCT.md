# CatOracle

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

用户选择 Next.js 全栈站，模型请求经服务端转发。使用 TypeScript。用户已确认先通过 GPT Sites 私有站点试用；Next.js App Router 源码通过 Vinext 兼容运行并构建为 Cloudflare Worker，同时保留标准 Next.js 自部署命令。

## Users

把 AI 占卜当作娱乐的中文用户。访客使用自己的模型服务 API Key。

## Product Purpose

把任意问题、对象与日期交给猫咪，用紫微斗数、奇门遁甲、梅花易数、占星术与塔罗牌的意象综合生成一份有趣的解读。

## Operating Context

输入问题 → 配置模型服务 → 发起占卜 → 阅读流式猫咪解读。用户原始提示词要求不搜索网络；应用不提供联网搜索工具。

## Capabilities and Constraints

- 默认 DeepSeek V4.1 Flash，API ID `deepseek-flash`；官方配置来源 https://api-docs.deepseek.com/zh-cn/quick_start/pricing/ 。
- 服务地址、模型名、API Key 可配置；通过 OpenAI 兼容 Chat Completions 协议连接。
- 访客自带密钥，无站长共享额度。密钥不应进入日志、仓库、响应、历史记录。
- 项目计划开源，现有 MIT 许可证保留。
- 插画后续补充；首版不使用参考站的作者插画。
- 假设：中文、移动端和桌面适配；首版无账户系统，历史仅保存在当前浏览器。
- 部署目标已确认：先发布到 GPT Sites 私有站点试用，是否公开发布另行决定。
- 未确定：真实密钥联调；不宣称真实调用已验证。

## Brand Commitments

猫咪为主角；参考 https://tarot.closeai.moe/ 的玩法，但用户明确选择重新设计整体视觉。名称沿用仓库 CatOracle。

## Evidence on Hand

用户提供的提示词、参考站和 DeepSeek 官方文档；仓库现有 MIT 许可证。没有定稿的品牌图片。

## Product Principles

- 趣味与猫咪口吻贯穿体验，解读明确属于娱乐。
- 不把象征性解读声称为真实预测或精确术数计算。
- 先让人完成一次提问，再展现详细解读。
- 对密钥的用途和保存方式说清楚。
