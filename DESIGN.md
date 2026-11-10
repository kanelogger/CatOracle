---
name: CatOracle
description: 粉色纸面、莓红操作与猫咪来信构成的轻松占卜界面。
colors:
  paper: "#f9eff1"
  ink: "#27344c"
  muted: "#6f6570"
  accent: "#a72e4b"
  accent-hover: "#87213b"
  white: "#fffaf9"
  line: "#e3d2d8"
  yellow: "#f6dfa1"
  yellow-ink: "#5d492a"
  green: "#38755f"
  action-text: "#fff8f8"
  selection: "#eed9df"
  field-border: "#d2bbc5"
  secondary-border: "#d4bdc6"
  secondary-hover: "#f2e2e7"
  error-surface: "#f4dce1"
  error-text: "#8c2543"
  success-surface: "#e2eee6"
  success-text: "#2f624c"
  placeholder: "#74676f"
typography:
  display:
    fontFamily: '"LXGW WenKai", "PingFang SC", serif'
    fontSize: "clamp(42px, 4.7vw, 65px)"
    fontWeight: 400
    lineHeight: 1.24
    letterSpacing: "-0.025em"
  headline:
    fontFamily: '"LXGW WenKai", "PingFang SC", serif'
    fontSize: "38px"
    fontWeight: 400
    lineHeight: 1.4
  reading-title:
    fontFamily: '"LXGW WenKai", "PingFang SC", serif'
    fontSize: "29px"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: '"Nunito Variable", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.65
  reading-body:
    fontFamily: '"Nunito Variable", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.95
  label:
    fontFamily: '"Nunito Variable", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "13px"
    fontWeight: 700
  action:
    fontFamily: '"Nunito Variable", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "14px"
    fontWeight: 700
  input-mobile:
    fontFamily: '"Nunito Variable", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "16px"
  fortune-reply:
    fontFamily: '"LXGW WenKai", "PingFang SC", serif'
    fontSize: "22px"
    fontWeight: 400
    lineHeight: 1.65
rounded:
  chip: "6px"
  control: "8px"
  message: "9px"
  action: "10px"
  notice: "12px"
  surface: "14px"
  circle: "50%"
spacing:
  space-8: "8px"
  space-10: "10px"
  space-12: "12px"
  space-14: "14px"
  space-16: "16px"
  space-18: "18px"
  space-20: "20px"
  space-24: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.action-text}"
    typography: "{typography.action}"
    rounded: "{rounded.action}"
    padding: "14px 22px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  button-secondary-hover:
    backgroundColor: "{colors.secondary-hover}"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    padding: "8px 0"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "12px 14px"
    width: "100%"
  input-mobile:
    typography: "{typography.input-mobile}"
    padding: "11px 12px"
  navigation-active:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.accent}"
    rounded: "{rounded.control}"
    padding: "10px 18px"
  example-chip:
    backgroundColor: "transparent"
    rounded: "{rounded.chip}"
    padding: "5px 10px"
  reading-surface:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
    padding: "38px 46px"
  fortune-ticket:
    backgroundColor: "{colors.yellow}"
    textColor: "{colors.yellow-ink}"
    rounded: "{rounded.surface}"
  fortune-reply:
    typography: "{typography.fortune-reply}"
---

# Design System: CatOracle

## Overview

**Creative North Star: "猫咪签语糖果铺"**

浅粉纸面承托普通、易识别的表单与导航；莓红色标出动作，奶黄色留给猫咪签纸。中文标题带轻松的书写感，正文和设置使用清楚的无衬线字。界面的趣味来自猫咪语气、色彩关系和一张轻轻倾斜的签纸，不妨碍提问、阅读或配置模型。

本文提取自当前实现，用于延续已落地的视觉系统；它不代表额外的用户审批或评审结论。首页的构图、使用模式和方向假设保留在 [首页说明](docs/surface-home.md)，不升级为所有页面的固定布局。

**Key Characteristics:**

- 有色纸面与细分隔线构成层次。
- 书写感标题与常规表单文字分工明确。
- 莓红色承担主动作、当前选择和焦点。
- 猫咪签纸是局部特色，设置与记录保持普通控件。

## Colors

主色带暖意，但正文保持深蓝墨色；奶黄与莓红分别承担签纸内容和可操作状态。

### Primary

- **莓红动作色** `accent`：主按钮、当前导航、正文小标题、链接与焦点轮廓。
- **深莓红** `accent-hover`：主按钮悬停状态。

### Secondary

- **奶黄签纸** `yellow`：猫咪来信卡片的整块底色。
- **签纸棕墨** `yellow-ink`：黄色卡片上的正文，避免将普通正文色机械移入签纸。

### Neutral

- **浅粉纸面** `paper`：全站背景，也是签纸打孔处显露的底色。
- **暖白纸层** `white`：输入框、设置字段与解读正文容器。
- **深蓝墨色** `ink`：主要正文、品牌和普通控件文字。
- **柔灰紫** `muted`：说明、元信息和次要操作。
- **粉灰线** `line`：导航、模块和列表的细分隔。
- **浅粉选择层** `selection`：选中导航与轻量悬停底色。

### States

`green` 表示已填写密钥的状态点，不代表已经完成连接验证。成功、错误分别使用 `success-*`、`error-*` 的底色与文字组合，同时显示可读提示；状态不只依靠颜色区分。

## Typography

**Display Font:** LXGW WenKai，回退到 PingFang SC 与 serif。项目通过 `public/fonts/lxgw-wenkai-ui.woff2` 加载中文 UI 子集，约 148 KB（十进制），使用 `font-display: swap`；字形不在子集时由字体栈回退。

**Body Font:** Nunito Variable 用于拉丁文字，中文正文使用系统字体回退。字体栈以 frontmatter 的 `body` 为准。

标题的书写感只用于大标题、签纸和解读标题。标签、说明、按钮、模型名称与长正文保持无衬线，方便扫描。当前实现没有独立的等宽视觉系统。

### Hierarchy

- **Display**：首页两行提问标题。基础尺寸为 frontmatter 的响应式值；窄屏固定为 43px，极窄屏为 39px，宽视口为 68px。
- **Headline**：设置与记录页标题；移动端为 30px。
- **Reading title**：解读问题标题；移动端为 25px。模型正文内的标题为 23px，移动端为 22px。
- **Body / Reading body**：普通界面与长文分开行距；移动端解读正文为 14px、1.9 行高。
- **Label**：模型配置表单标签。辅助说明小于正文，并使用柔灰紫色；不要把辅助字号用于主要阅读内容。

## Layout

全站容器居中，最大宽度为 1440px。通常左右留白为 64px；在 1100px 以下为 40px，620px 以下为 22px，370px 以下为 17px。1500px 以上的视口将左右留白增加到 80px。断点按当前 CSS 的实际最大或最小宽度条件解释。

首页使用提问区域与签纸区域的双栏，窄屏在 620px 以下改为先表单、后横向签纸。首页特有的比例和故事顺序见 surface brief；设置与历史沿用相同容器、导航和文字系统。

设置页的桌面布局为 240px 配置列表加弹性表单，最大宽度为 960px；表单自身最大宽度为 620px。800px 以下缩小列宽和间隔，成对字段切换为单列；620px 以下配置列表与表单上下排列，字段继续单列。

解读正文的容器最大宽度为 880px，留出独立阅读区域。历史列表通过横向分隔线组织，不给每一行单独套大卡片。常用控件间距集中在 frontmatter 列出的实际间距值；大段落和页面留白按所在容器调整，不存在全站统一的强制间距倍数。

## Elevation & Depth

页面大部分内容依靠粉色底面、暖白纸层和细线分组，不使用普遍的浮起阴影。阴影只出现在签纸与临时通知：前者强调一张可拿起的纸，后者与页面内容分离。

### Shadow Vocabulary

- **通知阴影**：使用 CSS 的 `--shadow`，作用于临时通知。
- **签纸阴影**：桌面上有暖棕色的偏移阴影，移动端改为更浅、更窄的投影。

准确阴影值保存在 `.impeccable/design.json` 的 `extensions.shadows` 中。解读正文、设置表单和历史行当前均没有投影，不为它们额外添加阴影层级。

## Shapes

使用轻圆角与细边框：纸面容器采用 `surface`，主按钮采用 `action`，普通输入和次按钮采用 `control`，问题示例采用 `chip`。圆形只用于品牌猫标、猫咪徽章和空状态图标，不代替表单控件。

签纸桌面版有圆角、横向虚线和两侧半圆缺口；移动版改为横向票券，虚线转为竖向。这个造型属于签纸组件，不扩散到设置和历史列表。

## Components

### Buttons

主按钮使用莓红底与浅色文字，基础最小高度为 50px；设置页与小屏有更紧凑的实际变体。悬停时使用深莓红，并上移 1px。次按钮透明底、细边框；文字操作无容器底色。禁用状态降低到 0.55 不透明度，取消悬停位移。

通用按钮过渡为 0.18 秒。所有交互元素保留莓红色的 2px 键盘焦点轮廓，通常外移 5px。移除配置与清空记录使用独立的危险文字操作及确认状态。

### Chips

问题示例是带细线、轻圆角的小按钮，点击填入完整问题。悬停增加浅粉底色；它们不表示某种术数已被选中，也不需要加入多选行为。

### Cards / Containers

解读容器使用暖白底与 `surface` 圆角，基础内边距见 frontmatter；移动端缩小至 23px 21px。演示提示在正文前单独显示浅暖黄块，来源信息和中断状态以文字注明。设置区域保持普通表单与配置列表，历史使用可点击行。

### Inputs / Fields

设置输入为暖白底、粉灰边框、`control` 圆角，基础最小高度为 46px。提问框采用更大的 `surface` 圆角，容器获得焦点时同时改变边框并显示细轮廓；内部 textarea 可纵向调整高度。占位文案使用 `placeholder` 色。日期保留原生日期控件，旁边标明“可选 · 北京时间”。

620px 以下，提问框、日期字段与设置页 input / select 统一使用 16px 字号；设置字段的移动内边距见 `input-mobile`，日期字段宽度为 150px。保持这一输入字号，避免移动浏览器在聚焦字段时自动放大页面。

密钥字段使用显示／隐藏图标按钮；提供真实标签与辅助文字。错误或成功信息出现在相应操作附近，保留文字说明。长模型名与解读内容允许换行，避免把表单撑出容器。

### Navigation

顶部使用品牌、问问猫／爪印簿导航与模型配置入口。当前导航采用浅粉底与莓红文字；页面状态不是靠图标单独表达。移动端收紧间距，并将模型配置收为带可访问名称的图标入口；极窄屏隐藏导航里的装饰图标。

### Fortune ticket

奶黄猫咪签纸承载短句与占卜状态。桌面默认旋转 5°，悬停减少倾斜并轻微上移；生成过程中轻轻起伏。等待时显示“猫咪正在拨弄，命运的线团”；收到正文后，展示第一段非标题文字的前 54 个字符，使用 `fortune-reply` 字号与短暂展开动画，并出现“展开这封来信”按钮。按钮滚动到解读正文；自动滚动在生成结束后发生。

移动端改为横向紧凑票券，并关闭生成时的起伏。回复摘要缩小为 15px、1.7 行高，展开按钮为 14px。正文流式光标与加载图标只用于进行中的状态。

当前猫咪与功能图标来自 Lucide SVG；定稿插画后续补充，不把现有图标描述为原创插画。大图替换时保留提问区与按钮的可见性。

在 `prefers-reduced-motion: reduce` 下关闭旋转、循环加载动画和平滑滚动，过渡与动画压缩至 0.01ms。这一可访问行为继续适用于新增交互。

## Do's and Don'ts

### Do:

- **Do** 延续浅粉纸底、深蓝正文、莓红动作与奶黄签纸的明确分工。
- **Do** 用书写感字体强调短标题，使用系统中文无衬线阅读长内容与配置表单。
- **Do** 保留键盘焦点、真实字段标签、可读状态文字与减少动态效果的支持。
- **Do** 从现有普通导航、按钮、字段和列表扩展新功能，让猫咪趣味落在局部。

### Don't:

- **Don't** 把首页的双栏或签纸造型强制套用到设置、记录及所有未来页面。
- **Don't** 将已填写密钥的绿色状态点写成“连接验证成功”。
- **Don't** 把预写示例显示成真实模型输出，或省略来源提示。
- **Don't** 使用参考站作者插画，或把待补的猫咪插画写成已经交付。
