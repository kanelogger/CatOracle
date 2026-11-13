import portraitUrl from "../public/art/cat-daoist-oracle.jpg";
import { DEMO_LABEL, DEMO_VERSION, demoReadingFromDraw } from "../src/lib/demo-reading";
import { beijingDate } from "../src/lib/ritual/astro";
import { createDraw, describeDraw, drawSummary, type DrawResult } from "../src/lib/ritual/draw";
import { fullName } from "../src/lib/ritual/iching";
import type { OracleReading } from "../src/lib/reading-schema";

const HISTORY_KEY = "catoracle.history.v1";
const EXAMPLES = ["我明天的面试", "这周我的桃花运", "我家猫今天会不会拆家"];
const ART_NAMES: Record<string, string> = {
  ziwei: "紫微斗数", qimen: "奇门遁甲", meihua: "梅花易数", astro: "占星术", tarot: "塔罗牌",
};

interface StoredReading {
  id: string;
  question: string;
  date?: string;
  draw: DrawResult;
  result: OracleReading;
  content: string;
  createdAt: string;
  modelName: string;
  isDemo: true;
}

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("missing #app");

let question = "";
let date = "";
let error = "";
let timer = 0;

function loadHistory(): StoredReading[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item === "object").slice(0, 20) as StoredReading[] : [];
  } catch {
    return [];
  }
}

function saveHistory(items: StoredReading[]): boolean {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 20)));
    return true;
  } catch {
    return false;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]!));
}

function shell(main: string) {
  root!.innerHTML = `
    <header class="top">
      <p class="brand">喵玄子</p>
      <nav>
        <button type="button" data-go="ask">问卦</button>
        <button type="button" data-go="history">签匣</button>
        <button type="button" data-go="settings">请神</button>
      </nav>
    </header>
    <main>${main}</main>
    <footer>
      <figure class="colophon">
        <img src="${portraitUrl}" width="864" height="1152" alt="蓝袍猫道士完整坐姿，手持签筒，身旁有铜钱与竹签。原创示例插画。">
        <figcaption>
          <p>模型生成，不是手绘</p>
          <p>${DEMO_VERSION} · ${DEMO_LABEL}。仅供娱乐。</p>
        </figcaption>
      </figure>
    </footer>`;
  root!.querySelectorAll<HTMLButtonElement>("[data-go]").forEach((button) => {
    button.addEventListener("click", () => {
      window.clearTimeout(timer);
      if (button.dataset.go === "history") renderHistory();
      else if (button.dataset.go === "settings") renderSettings();
      else renderAsk();
    });
  });
}

function fitQuestion(element: HTMLTextAreaElement) {
  element.style.height = "auto";
  element.style.height = `${element.scrollHeight}px`;
}

function renderAsk() {
  shell(`
    <section class="stage">
      <h1 id="ask-title" class="visually-hidden" tabindex="-1">问卦</h1>
      <form id="ask-form">
        <div class="when">
          <label for="date">哪一天</label>
          <input id="date" type="text" inputmode="numeric" autocomplete="off" size="8" placeholder="今天" value="${escapeHtml(date)}">
          <button type="button" id="pick-date">选择日期</button>
          <input id="date-native" class="date-native" type="date" tabindex="-1" aria-hidden="true" value="${/^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ""}">
        </div>
        <label class="q-label" for="question">问什么</label>
        <div class="ask-row">
          <textarea id="question" rows="1" maxlength="1200" placeholder="例如：我明天的面试" ${error ? 'aria-invalid="true" aria-describedby="ask-error"' : ""}>${escapeHtml(question)}</textarea>
          <button type="submit" class="cast">起卦</button>
        </div>
        ${error ? `<p id="ask-error" role="alert">${escapeHtml(error)}</p>` : ""}
        <div class="index" aria-label="示例问题">
          ${EXAMPLES.map((example, index) => `<button type="button" data-example="${escapeHtml(example)}"><span>0${index + 1}</span>${escapeHtml(example)}</button>`).join("")}
        </div>
      </form>
    </section>`);
  const form = root!.querySelector<HTMLFormElement>("#ask-form")!;
  const questionInput = root!.querySelector<HTMLTextAreaElement>("#question")!;
  const dateInput = root!.querySelector<HTMLInputElement>("#date")!;
  const nativeDate = root!.querySelector<HTMLInputElement>("#date-native")!;
  root!.querySelector("#pick-date")!.addEventListener("click", () => {
    if (typeof nativeDate.showPicker === "function") nativeDate.showPicker();
    else nativeDate.click();
  });
  nativeDate.addEventListener("change", () => {
    date = nativeDate.value;
    dateInput.value = date;
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    question = questionInput.value;
    date = dateInput.value;
    const trimmed = question.trim();
    if (!trimmed) {
      error = "先写下想问什么。";
      renderAsk();
      return;
    }
    error = "";
    startRitual(trimmed, date);
  });
  questionInput.addEventListener("input", () => {
    question = questionInput.value;
    fitQuestion(questionInput);
    if (!error) return;
    error = "";
    questionInput.removeAttribute("aria-invalid");
    questionInput.removeAttribute("aria-describedby");
    document.getElementById("ask-error")?.remove();
  });
  fitQuestion(questionInput);
  document.fonts?.ready.then(() => fitQuestion(questionInput));
  if (error) questionInput.focus();
  root!.querySelectorAll<HTMLButtonElement>("[data-example]").forEach((button) => {
    button.addEventListener("click", () => {
      question = button.dataset.example ?? "";
      date = dateInput.value;
      error = "";
      renderAsk();
    });
  });
}

function renderSettings() {
  shell(`
    <h1>请神</h1>
    <p>${DEMO_VERSION} 是不可连接的示例。这里不收集 API Key，也不连接模型。</p>
    <p class="hint">问卦会在本机完成摇签、掷钱和翻牌，并给出当次示例签。</p>`);
}

function startRitual(trimmed: string, dateValue: string) {
  const createdAt = new Date().toISOString();
  const draw = createDraw(trimmed);
  const target = dateValue || beijingDate(new Date(createdAt));
  let step = 0;
  let tosses = 0;
  let animating = false;
  let auto = false;
  const details = describeDraw(draw, target);

  const paint = () => {
    const cardShown = step === 3;
    const heads = step === 1 && !animating && tosses > 0 ? draw.coins[tosses - 1] - 6 : -1;
    const coinMarks = [0, 1, 2].map((coin) => {
      const blank = heads < 0;
      const face = blank ? "blank" : coin < heads ? "head" : "tail";
      const label = blank ? "" : coin < heads ? "字" : "背";
      return `<i data-face="${face}">${label}</i>`;
    }).join("");
    const tube = step === 0
      ? `<svg class="tube${animating ? " live" : ""}" width="96" height="128" viewBox="0 0 120 160" aria-hidden="true"><rect x="27" y="18" width="6" height="62" fill="#c4a574"/><rect x="41" y="26" width="6" height="62" fill="#c4a574"/><rect x="55" y="18" width="6" height="62" fill="#c4a574"/><rect x="69" y="26" width="6" height="62" fill="#c4a574"/><rect x="83" y="18" width="6" height="62" fill="#c4a574"/><rect x="30" y="8" width="8" height="22" fill="#8e3a2a"/><path d="M20 60h80l-8 92H28Z" fill="#6b442c" stroke="#241c16" stroke-width="2"/><text x="60" y="118" text-anchor="middle" font-size="22" fill="#f6efe2">签</text></svg>`
      : `<div class="lotstick"><strong>第 ${details.lot.number} 签</strong><em>${details.lot.level}签</em></div>`;
    const hex = draw.coins.slice(0, step > 1 ? 6 : tosses).map((value) => {
      const yang = value % 2 === 1;
      const changing = value === 6 || value === 9;
      return `<li class="hex-line" data-yang="${yang}" data-changing="${changing}"><i></i><i></i>${changing ? `<b>${value === 9 ? "○" : "×"}</b>` : ""}</li>`;
    }).join("");
    const card = `<div class="tarot" data-flipped="${step === 3}" data-flipping="${step === 2 && animating}">
      <div class="tarot-back" aria-hidden="true"><i></i></div>
      <div class="tarot-face" data-reversed="${details.tarot.reversed}"><small>${escapeHtml(details.tarot.numeral)}</small><strong>${escapeHtml(details.tarot.catName)}</strong><span>${escapeHtml(details.tarot.name)}</span></div>
    </div>`;
    const revealed = [
      step > 0 ? `第 ${details.lot.number} 签 · ${details.lot.level}` : "",
      step > 1 ? `本卦「${fullName(details.coins.primary)}」${details.coins.resulting ? `，之卦「${fullName(details.coins.resulting)}」` : ""}` : "",
    ].filter(Boolean).join("。");
    const object = step === 0
      ? tube
      : step === 1
        ? `<div class="coins${animating ? " live" : ""}" aria-hidden="true">${coinMarks}</div><ol class="hex">${hex}</ol>`
        : card;
    const caption = step === 0 ? "签筒待摇" : step === 1 ? `第 ${Math.min(tosses + 1, 6)} / 6 掷` : cardShown ? `${details.tarot.name} · ${details.tarot.reversed ? "逆位" : "正位"}` : "牌面朝下";
    shell(`
      <section class="ritual">
      <p class="kicker">为你所问</p>
      <p class="asked">${escapeHtml(trimmed)}</p>
      <ol class="steps">
        <li data-state="${step > 0 ? "done" : "current"}">一 · 摇签</li>
        <li data-state="${step > 1 ? "done" : step === 1 ? "current" : "todo"}">二 · 掷钱起卦</li>
        <li data-state="${step > 2 ? "done" : step === 2 ? "current" : "todo"}">三 · 翻牌</li>
      </ol>
      <div class="now">
        <h1>${["一 · 摇签", "二 · 掷钱起卦", "三 · 翻牌", "作法完成"][step]}</h1>
        ${object}
      </div>
      <p class="caption">${caption}</p>
      ${revealed ? `<p class="revealed">已揭：${escapeHtml(revealed)}</p>` : ""}
      <div class="actions">
        ${step < 3 ? `<button type="button" class="primary" id="act" aria-disabled="${animating || auto ? "true" : "false"}" aria-busy="${animating ? "true" : "false"}">${["摇签筒", "掷铜钱", "翻开塔罗"][step]}${step === 1 ? `（${tosses}/6）` : ""}</button>` : `<p id="ritual-status" tabindex="-1">签文已至</p>`}
        ${step < 3 && !auto ? `<button type="button" id="auto">一键作法</button>` : ""}
        <button type="button" id="cancel">取消这一卦</button>
      </div>
      <p class="hint">签、卦、牌在按下起卦时已在本机生成。${DEMO_VERSION}，不请求模型。</p>
      </section>`);
    (document.getElementById("act") ?? document.getElementById("ritual-status"))?.focus();
    root!.querySelector("#act")?.addEventListener("click", () => {
      if (document.getElementById("act")?.getAttribute("aria-disabled") === "true") return;
      act();
    });
    root!.querySelector("#auto")?.addEventListener("click", () => {
      auto = true;
      paint();
      if (animating) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(act, reduced() ? 0 : 380);
    });
    root!.querySelector("#cancel")!.addEventListener("click", () => {
      window.clearTimeout(timer);
      question = trimmed;
      date = dateValue;
      renderAsk();
    });
  };

  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const act = () => {
    if (animating || step === 3) return;
    animating = true;
    paint();
    const duration = reduced() ? 20 : step === 1 ? 650 : 1000;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      animating = false;
      if (step === 0) step = 1;
      else if (step === 1) {
        tosses += 1;
        if (tosses === 6) step = 2;
      } else {
        step = 3;
        const result = demoReadingFromDraw(trimmed, draw, target);
        const item: StoredReading = {
          id: crypto.randomUUID(),
          question: trimmed,
          date: dateValue || undefined,
          draw,
          result,
          content: JSON.stringify(result),
          createdAt,
          modelName: DEMO_VERSION,
          isDemo: true,
        };
        const saved = saveHistory([item, ...loadHistory().filter((record) => record.id !== item.id)]);
        paint();
        const warning = saved ? "" : "浏览器未能保存签匣，这张签文仍可在本页阅读。";
        window.setTimeout(() => renderReading(item, warning), reduced() ? 40 : 900);
        return;
      }
      paint();
      if (auto) timer = window.setTimeout(act, reduced() ? 0 : step === 1 && tosses > 0 ? 120 : 380);
    }, duration);
  };
  paint();
}

function renderReading(item: StoredReading, warning = "") {
  const target = item.date ?? beijingDate(new Date(item.createdAt));
  const details = describeDraw(item.draw, target);
  const view = item.result;
  shell(`
    <div class="reading">
    ${warning ? `<p class="hint" role="status">${escapeHtml(warning)}</p>` : ""}
    <article class="sheet" id="reading">
      <header class="sheet-head">
        <p class="seal">${escapeHtml(view.verdict)}</p>
        <div>
          <p class="asked">${escapeHtml(item.question)}${item.date ? ` · ${escapeHtml(item.date)}` : ""}</p>
          <h1 id="reading-title" tabindex="-1">${escapeHtml(view.title)}</h1>
        </div>
      </header>
      <blockquote>${view.poem.map((line) => `<span>${escapeHtml(line)}</span>`).join("")}</blockquote>
      <section class="advice"><h2>这一签说</h2><p>${escapeHtml(view.advice)}</p></section>
      <p class="core">${escapeHtml(view.summary)}</p>
      <details class="basis">
        <summary>抽出的依据</summary>
        ${view.arts.map((art) => `<article><h3><small>${escapeHtml(ART_NAMES[art.key] ?? "")}</small>${escapeHtml(art.headline)}</h3><p>${escapeHtml(art.text)}</p></article>`).join("")}
        <dl class="strip">
          <div><dt>猫签</dt><dd>第 ${details.lot.number} 签 · ${details.lot.level}</dd></div>
          <div><dt>铜钱卦</dt><dd>${fullName(details.coins.primary)}${details.coins.resulting ? ` → ${fullName(details.coins.resulting)}` : ""}</dd></div>
          <div><dt>梅花</dt><dd>${fullName(details.meihua.hexagram)}</dd></div>
          <div><dt>塔罗</dt><dd>${details.tarot.name}${details.tarot.reversed ? "（逆）" : "（正）"}</dd></div>
          <div><dt>太阳</dt><dd>${details.sunSign.symbol} ${details.sunSign.name}</dd></div>
        </dl>
      </details>
    </article>
    </div>`);
  document.getElementById("reading-title")?.focus();
}

function renderHistory() {
  const items = loadHistory();
  shell(`
    <h1>签匣</h1>
    <p>最近 20 张签文，只保存在当前浏览器。</p>
    ${items.length ? `<ol class="history">${items.map((item, index) => `
      <li><button type="button" data-open="${index}">
        <strong>${escapeHtml(item.question)}</strong>
        <span>${escapeHtml(item.result?.verdict ?? "签")} · ${DEMO_LABEL} · ${DEMO_VERSION}</span>
      </button></li>`).join("")}</ol>` : `<div class="empty"><h2>签匣还空着</h2><p>问过一卦之后，签文会留在这里。</p></div>`}`);
  const saved = root!.querySelector<HTMLButtonElement>("[data-open]");
  saved?.focus();
  root!.querySelectorAll<HTMLButtonElement>("[data-open]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = loadHistory()[Number(button.dataset.open)];
      if (item) renderReading(item);
    });
  });
}

renderAsk();
