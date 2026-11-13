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
<title>喵玄子概念 A · 问句</title>
<style>
${shared}
:root { --q-size: clamp(34px, 6.5vw, 84px); }
body { min-height: 100dvh; display: flex; flex-direction: column; }
.bar { justify-content: space-between; border-bottom: 0; padding: 20px 48px 0; }
.brand { margin: 0; font-family: var(--display); font-weight: 400; font-size: 18px; letter-spacing: .16em; line-height: 1; }
.bar nav { display: flex; gap: 20px; }
.bar button { font-size: 15px; }
.bar button[aria-current="page"] { color: var(--ink); }
main { flex: 1 0 auto; width: min(1080px, calc(100% - 112px)); margin: 0 auto; padding: clamp(96px, 15vh, 136px) 0 16px; }
.date-row { margin: 0 0 18px; gap: 12px 16px; flex-wrap: wrap; }
.date-row label { font-size: 14px; color: var(--muted); letter-spacing: .06em; }
.date-row input { width: 6.5rem; min-width: 0; font-size: 15px; border-bottom-color: var(--line); }
.date-btn { font-size: 14px; color: var(--muted); border-bottom-color: transparent; }
.q-label { display: block; margin: 0 0 4px; font-size: 13px; letter-spacing: .08em; color: var(--muted); }
.ask { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px 28px; align-items: end; }
textarea { font-family: var(--ui); font-weight: 400; font-size: var(--q-size); line-height: 1.22; min-height: 1.22em; padding: 0 0 .06em; border-bottom: 1px solid var(--ink); resize: none; overflow: hidden; }
textarea::placeholder { color: rgba(36, 28, 22, .78); opacity: 1; }
.go { min-width: 7.25rem; min-height: 52px; margin-bottom: 1px; }
#note { margin: 8px 0 0; min-height: 0; }
.index { margin-top: 18px; gap: 0 28px; }
.index button { font-size: 15px; color: var(--muted); }
.colophon { display: flex; align-items: center; gap: 12px; margin-top: 28px; }
.colophon img { width: 52px; height: auto; outline: 1px solid var(--line); outline-offset: 3px; }
.colophon p { margin: 0; font-size: 12px; line-height: 1.45; color: var(--muted); white-space: nowrap; }
@media (max-width: 720px) {
  .bar { padding: 16px 16px 0; }
  .brand { font-size: 17px; letter-spacing: .1em; }
  main { width: min(100% - 32px, 1080px); padding-top: clamp(48px, 7vh, 72px); }
  .ask { grid-template-columns: minmax(0, 1fr); }
  textarea { font-size: clamp(36px, 9.2vw, 40px); }
  .go { width: 100%; }
  .colophon { margin-top: 28px; }
}
</style>
</head>
<body>
<header class="bar">
  <p class="brand">喵玄子</p>
  <nav aria-label="主导航">
    <button type="button" aria-current="page">问卦</button>
    <button type="button">签匣</button>
    <button type="button">请神</button>
  </nav>
</header>
<main>
  <form id="ask">
    <div class="date-row">
      <label for="date">哪一天</label>
      <input id="date" type="text" inputmode="numeric" autocomplete="off" placeholder="今天" value="">
      <button type="button" class="date-btn" id="pick">选择日期</button>
      <input id="native" type="date" tabindex="-1" aria-hidden="true">
    </div>
    <label class="q-label" for="question">问什么</label>
    <div class="ask">
      <textarea id="question" rows="1" placeholder="例如：我明天的面试" aria-describedby="note"></textarea>
      <button class="go" type="submit">起卦</button>
    </div>
    <p id="note" role="status"></p>
    <div class="index" aria-label="示例问题">${examples}</div>
  </form>
  <aside class="colophon">
    <img src="data:image/jpeg;base64,${cat}" width="864" height="1152" alt="蓝袍猫道士坐姿。原创示例插画。">
    <p>模型生成，不是手绘</p>
  </aside>
</main>
<script>
${script}
function fitQuestion() {
  question.style.height = "auto";
  question.style.height = question.scrollHeight + "px";
}
question.addEventListener("input", () => {
  note.textContent = "";
  question.removeAttribute("aria-invalid");
  fitQuestion();
});
document.querySelectorAll("[data-example]").forEach((button) => {
  button.addEventListener("click", () => requestAnimationFrame(fitQuestion));
});
form.addEventListener("submit", () => {
  if (!question.value.trim()) question.setAttribute("aria-invalid", "true");
});
fitQuestion();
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
