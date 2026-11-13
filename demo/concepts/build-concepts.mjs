import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const font = readFileSync(resolve(root, "public/fonts/lxgw-wenkai-subset.woff2")).toString("base64");
const cat = readFileSync(resolve(root, "public/art/cat-daoist-oracle.jpg")).toString("base64");
const outDir = resolve(root, "demo/concepts");
mkdirSync(outDir, { recursive: true });

const shared = `
@font-face { font-family: "LXGW WenKai"; src: url(data:font/woff2;base64,${font}) format("woff2"); font-weight: 400; font-style: normal; }
:root { --ink:#241c16; --muted:#5a4e43; --line:#d5c7b4; --paper:#efe6d6; --ui:"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","WenQuanYi Micro Hei",sans-serif; --display:"LXGW WenKai","Songti SC",serif; }
* { box-sizing: border-box; }
body { margin: 0; min-width: 320px; background: var(--paper); color: var(--ink); font: 16px/1.5 var(--ui); }
button, input, textarea { font: inherit; color: inherit; }
button { cursor: pointer; }
:focus-visible { outline: 2px solid #241c16; outline-offset: 3px; }
.bar { display: flex; justify-content: flex-end; gap: 18px; align-items: center; padding: 14px 28px; border-bottom: 1px solid var(--line); }
.bar button { min-height: 44px; border: 0; border-bottom: 1px solid transparent; background: none; color: var(--muted); padding: 0 2px; }
.date-row { display: flex; align-items: center; gap: 10px; }
.date-row label { font-size: 15px; }
.date-row input { width: 8rem; min-height: 44px; border: 0; border-bottom: 1px solid var(--ink); background: transparent; font-size: 16px; }
.date-btn { min-height: 44px; padding: 0 2px; border: 0; border-bottom: 1px solid var(--muted); background: transparent; color: var(--muted); font-size: 15px; }
.go { min-height: 48px; padding: 0 22px; border: 0; background: var(--ink); color: #f7f3ea; font-size: 16px; font-weight: 600; letter-spacing: .08em; }
.index { display: flex; flex-wrap: wrap; gap: 8px 22px; }
.index button { min-height: 44px; border: 0; background: none; padding: 0; text-align: left; }
.index button span { margin-right: 8px; color: var(--muted); font-variant-numeric: tabular-nums; font-size: 13px; }
#note { min-height: 1.4em; color: #8d3b2c; font-size: 14px; }
input[type="date"] { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
textarea { width: 100%; border: 0; background: transparent; resize: vertical; font-family: var(--ui); font-weight: 400; overflow-wrap: anywhere; }
`;

const script = `
const form = document.querySelector("#ask");
const question = document.querySelector("#question");
const note = document.querySelector("#note");
document.querySelectorAll("[data-example]").forEach((button) => {
  button.addEventListener("click", () => {
    question.value = button.dataset.example;
    note.textContent = "";
    question.focus();
  });
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!question.value.trim()) {
    note.textContent = "先写下想问什么。";
    question.focus();
    return;
  }
  note.textContent = "起卦只带走这一句，日期保持不动。";
});
`;

const examples = ["我明天的面试", "这周我的桃花运", "我家猫今天会不会拆家"]
  .map((item, index) => `<button type="button" data-example="${item}"><span>0${index + 1}</span>${item}</button>`)
  .join("");

const a = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>喵玄子概念 A · 书脊横句</title>
<style>
${shared}
.sheet { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 28px 36px; width: min(1040px, calc(100% - 64px)); margin: 48px auto 32px; align-items: start; }
.spine h1 { writing-mode: vertical-rl; font-family: var(--display); font-weight: 400; font-size: 34px; letter-spacing: .18em; line-height: 1; margin: 0 0 18px; }
.spine figure { margin: 0; width: 96px; }
.spine img { display: block; width: 96px; height: auto; outline: 1px solid var(--line); outline-offset: 4px; }
.spine figcaption { margin-top: 8px; font-size: 11px; line-height: 1.45; color: var(--muted); }
.spine figcaption span { display: block; }
.date-row { margin-bottom: 18px; }
.ask-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 20px; align-items: end; }
textarea { font-size: 32px; line-height: 1.35; padding: 4px 0 8px; border-bottom: 1px solid var(--ink); min-height: 0; }
textarea::placeholder { color: var(--muted); }
.index { margin-top: 14px; }
#note { margin-top: 10px; }
@media (max-width: 720px) {
  .bar { padding-inline: 16px; }
  .sheet { grid-template-columns: 1fr; width: min(100% - 32px, 1040px); margin-top: 20px; gap: 16px; }
  .spine { display: flex; align-items: center; gap: 12px; }
  .spine h1 { writing-mode: horizontal-tb; font-size: 28px; letter-spacing: .06em; margin: 0; }
  .spine figure { width: 56px; display: flex; align-items: center; gap: 8px; }
  .spine img { width: 56px; }
  .spine figcaption { margin: 0; white-space: nowrap; }
  .spine figcaption span { display: inline; }
  .spine figcaption span + span::before { content: "，"; }
  .ask-row { grid-template-columns: 1fr; gap: 10px; }
  textarea { font-size: 22px; }
  .go { width: 100%; }
}
</style>
</head>
<body>
<header class="bar">
  <nav aria-label="主导航">
    <button type="button">问卦</button>
    <button type="button">签匣</button>
    <button type="button">请神</button>
  </nav>
</header>
<div class="sheet">
  <div class="spine">
    <h1>喵玄子</h1>
    <figure>
      <img src="data:image/jpeg;base64,${cat}" width="864" height="1152" alt="蓝袍猫道士坐姿。原创示例插画。">
      <figcaption><span>模型生成</span><span>不是手绘</span></figcaption>
    </figure>
  </div>
  <form id="ask">
    <div class="date-row">
      <label for="date">哪一天</label>
      <input id="date" type="text" inputmode="numeric" autocomplete="off" placeholder="今天" value="">
      <button type="button" class="date-btn" id="pick">选择日期</button>
      <input id="native" type="date" tabindex="-1" aria-hidden="true" class="native">
    </div>
    <div class="ask-row">
      <textarea id="question" rows="1" placeholder="例如：我明天的面试" aria-label="问什么"></textarea>
      <button class="go" type="submit">起卦</button>
    </div>
    <div class="index" aria-label="示例问题">${examples}</div>
    <p id="note" role="status"></p>
  </form>
</div>
<script>
${script}
document.querySelector("#pick").addEventListener("click", () => {
  const native = document.querySelector("#native");
  if (native.showPicker) native.showPicker();
});
document.querySelector("#native").addEventListener("change", (event) => {
  document.querySelector("#date").value = event.target.value;
});
</script>
</body>
</html>
`;

const b = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>喵玄子概念 B · 中轴题签</title>
<style>
${shared}
.plate { width: min(640px, calc(100% - 48px)); margin: 28px auto 40px; text-align: center; }
.plate figure { margin: 0 auto; width: 100%; }
.plate img { display: block; width: 168px; height: auto; margin: 0 auto; outline: 1px solid var(--line); outline-offset: 6px; }
.plate figcaption { margin-top: 8px; font-size: 12px; color: var(--muted); white-space: nowrap; }
.word { font-family: var(--display); font-weight: 400; font-size: 40px; line-height: 1; margin: 18px 0 0; }
.rule { display: flex; justify-content: center; align-items: center; gap: 12px; margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--line); }
textarea { margin-top: 18px; font-size: 28px; line-height: 1.45; text-align: center; border-bottom: 1px solid var(--ink); padding: 6px 0 10px; }
textarea::placeholder { color: var(--muted); }
.thirds { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 8px; }
.thirds button { min-height: 64px; border: 0; border-top: 1px solid var(--line); background: none; padding: 10px 6px 0; display: grid; gap: 4px; justify-items: center; }
.thirds span { color: var(--muted); font-size: 12px; }
.go { margin-top: 18px; min-width: 9rem; }
#note { margin-top: 12px; }
@media (max-width: 720px) {
  .bar { padding-inline: 16px; }
  .plate { width: min(100% - 32px, 640px); margin-top: 16px; }
  .plate img { width: 96px; }
  .word { font-size: 28px; margin-top: 12px; }
  .rule { flex-wrap: wrap; }
  textarea { font-size: 22px; text-align: left; }
  .thirds { grid-template-columns: 1fr; gap: 0; text-align: left; }
  .thirds button { grid-template-columns: 2rem 1fr; justify-items: start; align-items: center; min-height: 44px; padding: 0; border-top: 0; border-bottom: 1px solid var(--line); }
  .go { width: 100%; }
}
</style>
</head>
<body>
<header class="bar">
  <nav aria-label="主导航">
    <button type="button">问卦</button>
    <button type="button">签匣</button>
    <button type="button">请神</button>
  </nav>
</header>
<main class="plate">
  <figure>
    <img src="data:image/jpeg;base64,${cat}" width="864" height="1152" alt="蓝袍猫道士坐姿。原创示例插画。">
    <figcaption>模型生成，不是手绘</figcaption>
  </figure>
  <h1 class="word">喵玄子</h1>
  <form id="ask">
    <div class="rule date-row">
      <label for="date">哪一天</label>
      <input id="date" type="text" inputmode="numeric" autocomplete="off" placeholder="今天">
      <button type="button" class="date-btn" id="pick">选择日期</button>
      <input id="native" type="date" tabindex="-1" aria-hidden="true">
    </div>
    <textarea id="question" rows="2" placeholder="例如：我明天的面试" aria-label="问什么"></textarea>
    <div class="thirds index" aria-label="示例问题">${examples}</div>
    <button class="go" type="submit">起卦</button>
    <p id="note" role="status"></p>
  </form>
</main>
<script>
${script}
document.querySelector("#pick").addEventListener("click", () => {
  const native = document.querySelector("#native");
  if (native.showPicker) native.showPicker();
});
document.querySelector("#native").addEventListener("change", (event) => {
  document.querySelector("#date").value = event.target.value;
});
</script>
</body>
</html>
`;

writeFileSync(resolve(outDir, "a-spine.html"), a);
writeFileSync(resolve(outDir, "b-plate.html"), b);
console.log("wrote concepts", a.length, b.length);
