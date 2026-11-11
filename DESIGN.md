# CatOracle 设计说明：夜观星象

## 基调

深夜道观的屋顶，一只穿道袍的猫在看星星。神秘但不吓人，可爱但有仪式感。

## 色彩（见 `src/app/globals.css`）

| Token | 用途 |
| --- | --- |
| `--night-900` / `--night-800` | 页面夜空底色、卡片底 |
| `--gold` / `--star` | 金色星点、标题、描边 |
| `--cinnabar` | 朱砂印章、吉凶、强调 |
| `--paper` / `--ink` | 签文纸面与墨色 |

`body::before` 绘一层淡星点；减少动效时仪式动画直接揭晓结果。

## 字体

标题与签诗用 **霞鹜文楷屏幕版**（`lxgw-wenkai-screen-webfont`，族名 `LXGW WenKai Screen`），正文用系统无衬线。分享图同样走文楷，避免导出缺字。

## 结构

1. **问卦**：问谁 / 问什么 + 哪一天，附示例与模型选择。
2. **作法**：签筒、三枚铜钱 ×6、翻塔罗；可逐步或一键；请求在作法期间发出。
3. **签文**：吉凶印章、签诗、五术卡片、寄语与幸运提示；作法摘要条。
4. **操作**：复制、下载 Markdown、导出分享图；导航「问卦 / 签匣 / 请神」。

## 配图

占位在 `src/components/art.tsx`（`CatDaoist`、`BaguaRing`、`LotTube`）。正式插画提示词、尺寸与透明要求见 [docs/art-prompts.md](docs/art-prompts.md)。
