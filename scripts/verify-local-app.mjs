/**
 * Browser checks against a running local CatOracle.
 * Usage: BASE_URL=http://localhost:3000 node scripts/verify-local-app.mjs
 * Fixed draws come from tests/fixtures/fixed-draw-calls.json and are applied
 * only inside this script, by answering Uint32Array(1) reads. The app's draw
 * is otherwise unchanged.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const base = process.env.BASE_URL ?? "http://localhost:3000";
const artifactDir = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";
const chrome = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const calls = JSON.parse(readFileSync(resolve(root, "tests/fixtures/fixed-draw-calls.json"), "utf8"));
const modelPattern = /\/api\/oracle|\/api\/models|deepseek|openai|openrouter|bigmodel|volces|anthropic|generativelanguage|googleapis/i;

mkdirSync(artifactDir, { recursive: true });

const checks = [];
const requests = [];
function check(name, ok, detail = "") {
  checks.push({ name, ok: !!ok, detail: detail == null ? "" : String(detail) });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function prepare(page, { reduced = false, denyStorage = false } = {}) {
  if (denyStorage) {
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new DOMException("denied", "SecurityError");
        },
      });
    });
  }
  if (reduced) {
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  }
  page.on("request", (request) => {
    const frameUrl = request.frame()?.url() ?? "";
    if (!frameUrl.startsWith(base)) return;
    requests.push({ url: request.url(), method: request.method(), resource: request.resourceType() });
  });
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("#question", { timeout: 15000 });
  if (!denyStorage) {
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#question", { timeout: 15000 });
  }
  await page.evaluate(() => document.fonts?.ready);
}

async function overflow(page) {
  return page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
}

async function shot(page, name) {
  const file = resolve(artifactDir, `${name}.png`);
  await page.screenshot({ path: file });
  return file;
}

async function installDraw(page, name) {
  await page.evaluate((values) => {
    const queue = [...values];
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array && array.length === 1 && queue.length) {
        array[0] = queue.shift();
        return array;
      }
      return original(array);
    };
  }, calls[name]);
}

async function setQuestion(page, value) {
  await page.evaluate((next) => {
    const element = document.querySelector("#question");
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(element, next);
    element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: next }));
  }, value);
}

async function clickLabel(page, label) {
  const found = await page.evaluate((text) => {
    const button = [...document.querySelectorAll("button")].find((item) => item.textContent.replace(/\s+/g, "").includes(text.replace(/\s+/g, "")));
    button?.click();
    return !!button;
  }, label);
  if (!found) throw new Error(`missing control ${label}`);
}

async function slip(page) {
  return page.evaluate(() => {
    const title = document.querySelector("#reading-title");
    const adviceHeading = [...document.querySelectorAll("h2")].find((item) => item.textContent?.includes("这一签说"));
    return {
      seal: title?.closest("header")?.querySelector("[aria-label]")?.textContent?.trim() ?? "",
      label: title?.closest("header")?.querySelector("[aria-label]")?.getAttribute("aria-label") ?? "",
      title: title?.textContent?.trim() ?? "",
      question: title?.previousElementSibling?.textContent?.trim() ?? "",
      poem: [...document.querySelectorAll("blockquote span")].map((item) => item.textContent ?? "").join(""),
      advice: adviceHeading?.nextElementSibling?.textContent?.trim() ?? "",
      summary: document.querySelector("details")?.previousElementSibling?.textContent?.trim() ?? "",
      warning: [...document.querySelectorAll("[role=status]")].map((item) => item.textContent?.trim() ?? "").join(" "),
      body: document.body.innerText,
    };
  });
}

async function stored(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("catoracle.history.v1");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed[0] ?? null : null;
  });
}

function poemOf(record) {
  return (record?.result?.poem ?? []).map((line, index) => `${line}${index % 2 === 0 ? "，" : "。"}`).join("");
}

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars"],
});

try {
  const desktop = await browser.newPage();
  await desktop.setViewport({ width: 1280, height: 800 });
  await prepare(desktop);
  const examples = await desktop.$$eval("[aria-label='示例问题'] button", (nodes) => nodes.map((node) => node.textContent?.trim() ?? ""));
  check("three shortcuts and no named person", examples.length === 3 && examples.every((item) => !item.includes("黄仁勋")) && examples.some((item) => item.includes("我明天的面试")), examples.join(" | "));
  await desktop.click("button[type='submit']");
  const empty = await desktop.evaluate(() => ({
    error: document.querySelector("#ask-error")?.textContent?.trim() ?? "",
    invalid: document.querySelector("#question")?.getAttribute("aria-invalid"),
    described: document.querySelector("#question")?.getAttribute("aria-describedby"),
    focus: document.activeElement?.id ?? "",
  }));
  check("empty question is rejected and focused", empty.error === "先写下想问什么。" && empty.invalid === "true" && empty.described === "ask-error" && empty.focus === "question", JSON.stringify(empty));
  await shot(desktop, "desktop-empty-error-1280");
  await desktop.type("#question", " ");
  await desktop.click("button[type='submit']");
  const spaces = await desktop.$eval("#ask-error", (element) => element.textContent?.trim() ?? "");
  check("spaces alone are still an empty question", spaces === "先写下想问什么。", spaces);
  await desktop.type("#question", "日");
  const corrected = await desktop.evaluate(() => ({
    error: document.querySelector("#ask-error")?.textContent ?? "",
    invalid: document.querySelector("#question")?.getAttribute("aria-invalid"),
  }));
  check("typing clears the empty-question error", corrected.error === "" && corrected.invalid !== "true", JSON.stringify(corrected));
  await desktop.type("#date", "2026-11-19");
  await clickLabel(desktop, "这周我的桃花运");
  const kept = await desktop.evaluate(() => ({
    date: document.querySelector("#date").value,
    question: document.querySelector("#question").value,
  }));
  check("shortcut keeps the date", kept.date === "2026-11-19" && kept.question === "这周我的桃花运", JSON.stringify(kept));
  await setQuestion(desktop, "明日面试");
  await desktop.evaluate(() => document.fonts.ready);
  const shortField = await desktop.$eval("#question", (element) => {
    const row = element.parentElement.getBoundingClientRect().width;
    return {
      font: getComputedStyle(element).fontSize,
      width: element.getBoundingClientRect().width,
      row,
      mode: element.dataset.length ?? "short",
    };
  });
  check("short question stays large and does not span the row", shortField.mode === "short" && Number.parseFloat(shortField.font) > 80 && shortField.width < shortField.row - 40, JSON.stringify(shortField));
  const askOverflow = await overflow(desktop);
  check("1280 ask has no horizontal overflow", askOverflow.scroll <= askOverflow.client + 1, JSON.stringify(askOverflow));
  await shot(desktop, "desktop-ask-1280");

  await setQuestion(desktop, "合成");
  await desktop.evaluate(() => {
    const element = document.querySelector("#question");
    element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(element, "问".repeat(30));
    element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertCompositionText" }));
  });
  await desktop.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const duringComposition = await desktop.$eval("#question", (element) => element.dataset.length ?? "short");
  await desktop.evaluate(() => {
    const element = document.querySelector("#question");
    element.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: element.value }));
  });
  await desktop.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const afterComposition = await desktop.$eval("#question", (element) => ({
    mode: element.dataset.length ?? "short",
    value: [...element.value].length,
  }));
  check("composition does not switch size before it ends", duringComposition === "short" && afterComposition.mode === "long" && afterComposition.value === 30, JSON.stringify({ during: duringComposition, ...afterComposition }));

  await setQuestion(desktop, "");
  await desktop.focus("#question");
  await desktop.evaluate((value) => document.execCommand("insertText", false, value), "问".repeat(400));
  await desktop.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  const longField = await desktop.$eval("#question", (element) => ({
    length: [...element.value].length,
    mode: element.dataset.length ?? "short",
    font: getComputedStyle(element).fontSize,
    scrollTop: element.scrollTop,
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    buttonBottom: document.querySelector("button[type='submit']")?.getBoundingClientRect().bottom ?? -1,
  }));
  check("400-character question scrolls inside the field", longField.length === 400 && longField.mode === "long" && longField.font === "22px" && longField.scrollHeight > longField.clientHeight && longField.scrollTop + longField.clientHeight >= longField.scrollHeight - 4, JSON.stringify(longField));
  check("cast button stays inside an 800px viewport", longField.buttonBottom > 0 && longField.buttonBottom < 800, String(longField.buttonBottom));
  await shot(desktop, "desktop-long-question-1280");
  await desktop.focus("#question");
  await desktop.keyboard.press("End");
  await desktop.keyboard.type("多");
  const undoModifier = process.platform === "darwin" ? "Meta" : "Control";
  await desktop.keyboard.down(undoModifier);
  await desktop.keyboard.press("KeyZ");
  await desktop.keyboard.up(undoModifier);
  let undoMethod = `${undoModifier}+Z`;
  if (await desktop.$eval("#question", (element) => [...element.value].length) === 401) {
    // macOS headless Chrome may not route the OS accelerator. Exercise its
    // native editing history instead; never replace the textarea value here.
    await desktop.evaluate(() => document.execCommand("undo"));
    undoMethod = "Chromium native undo (headless shortcut fallback)";
  }
  const undone = await desktop.$eval("#question", (element) => ({
    length: [...element.value].length,
    tail: element.value.slice(-1),
    mode: element.dataset.length ?? "short",
  }));
  check("undo restores the 400-character question and keeps it long", undone.length === 400 && undone.tail === "问" && undone.mode === "long", JSON.stringify({ ...undone, method: undoMethod }));
  await setQuestion(desktop, "明日面试");
  const backToShort = await desktop.$eval("#question", (element) => ({
    mode: element.dataset.length ?? "short",
    font: Number.parseFloat(getComputedStyle(element).fontSize),
  }));
  check("four characters return to the large question", backToShort.mode === "short" && backToShort.font > 80, JSON.stringify(backToShort));

  await desktop.focus("#question");
  await installDraw(desktop, "midReversed");
  await desktop.evaluate(() => {
    const form = document.querySelector("form");
    form.requestSubmit();
    form.requestSubmit();
  });
  await desktop.waitForSelector("#act", { timeout: 5000 });
  const entered = await desktop.$eval("#act", (element) => element.textContent?.trim() ?? "");
  check("repeated enter starts one ritual and does not advance it", entered === "摇签筒", entered);
  const manual = ["掷铜钱（0/6）", "掷铜钱（1/6）", "掷铜钱（2/6）", "掷铜钱（3/6）", "掷铜钱（4/6）", "掷铜钱（5/6）", "翻开塔罗", "签文已至"];
  const seen = [];
  for (const expected of manual) {
    const before = await desktop.evaluate(() => document.querySelector("#act")?.textContent?.trim() ?? document.querySelector("#ritual-status")?.textContent?.trim() ?? "");
    await desktop.evaluate(() => {
      const button = document.querySelector("#act");
      button?.click();
      button?.click();
    });
    await desktop.waitForFunction((previous) => {
      const now = document.querySelector("#act")?.textContent?.trim() || document.querySelector("#ritual-status")?.textContent?.trim() || "";
      return now !== previous;
    }, { timeout: 5000 }, before);
    const now = await desktop.evaluate(() => document.querySelector("#act")?.textContent?.trim() || document.querySelector("#ritual-status")?.textContent?.trim() || "");
    const focus = await desktop.evaluate(() => document.activeElement?.id ?? "");
    seen.push(`${now}#${focus}`);
    check(`manual step ${expected}`, now.includes(expected) && (expected === "签文已至" ? focus === "ritual-status" : focus === "act"), `${now} focus=${focus}`);
    if (expected === "掷铜钱（2/6）") await shot(desktop, "desktop-ritual-1280");
  }
  check("manual steps did not skip", seen.length === manual.length, seen.join(" > "));
  await desktop.waitForSelector("#reading-title", { timeout: 5000 });
  const first = await slip(desktop);
  const record = await stored(desktop);
  check("desktop slip matches the fixed reversed draw", first.seal === "中" && first.title === "中签·流浪小猫" && first.poem.includes("月有阴晴时") && first.advice.includes("冒失、犹豫、错过起点") && first.summary.includes("塔罗愚者逆位") && first.question.includes("明日面试 · 2026-11-19"), JSON.stringify(first));
  check("saved slip matches the screen", poemOf(record) === first.poem && record?.result?.title === first.title && record?.date === "2026-11-19" && record?.question === "明日面试" && record?.isDemo === true, record?.result?.title ?? "missing");
  check("a successful save does not claim 已保存", !first.body.includes("已保存") && !first.warning.includes("未能保存"), first.warning);
  check("reading has no copy, download, or share controls", !first.body.includes("复制") && !first.body.includes("下载") && !first.body.includes("分享"), "");
  await desktop.click("details summary");
  const basis = await desktop.$eval("details", (element) => element.innerText);
  check("basis expands with the same card and lot", basis.includes("抽出的依据") && basis.includes("愚者") && basis.includes("（逆）") && basis.includes("第 3 签") && basis.includes("月有阴晴时"), basis.slice(0, 180));
  await shot(desktop, "desktop-reading-mid-reversed-1280");
  await desktop.reload({ waitUntil: "domcontentloaded" });
  await desktop.waitForSelector("#question");
  await clickLabel(desktop, "签匣");
  await desktop.waitForSelector("main ol button");
  const historyText = await desktop.$eval("main ol button", (element) => element.innerText);
  check("history keeps the grade and the demo label", historyText.includes("明日面试") && historyText.includes("中签") && historyText.includes("示例签 · 未调用模型") && historyText.includes("demo v0.5"), historyText.replace(/\n/g, " "));
  await shot(desktop, "desktop-history-1280");
  await desktop.click("main ol button");
  await desktop.waitForSelector("#reading-title");
  const reopened = await slip(desktop);
  check("reopen keeps the question, date, poem and title", reopened.title === first.title && reopened.poem === first.poem && reopened.question === first.question && reopened.advice === first.advice, reopened.title);
  await clickLabel(desktop, "请神");
  const settings = await desktop.evaluate(() => ({
    text: document.querySelector("main")?.innerText ?? "",
    passwords: document.querySelectorAll("input[type='password']").length,
    keys: document.body.innerText.includes("API Key") && document.body.innerText.includes("保存并使用"),
  }));
  check("请神 restores model settings", settings.keys && settings.passwords === 1 && settings.text.includes("获取模型列表"), settings.text.replace(/\n/g, " ").slice(0, 180));
  await shot(desktop, "desktop-settings-1280");
  await clickLabel(desktop, "问卦");
  await desktop.waitForSelector("img[alt*='猫道士']");
  const portrait = await desktop.$eval("img[alt*='猫道士']", (element) => element.naturalWidth);
  const sourceNote = await desktop.evaluate(() => {
    document.querySelector("details summary")?.click();
    return document.querySelector("figcaption")?.innerText ?? "";
  });
  check("cat portrait and source note are shown", portrait > 0 && sourceNote.includes("模型生成，不是手绘"), sourceNote);

  await desktop.keyboard.press("Tab");
  const outline = await desktop.evaluate(() => {
    const element = document.activeElement;
    const style = getComputedStyle(element);
    return { id: element?.id ?? "", name: element?.textContent?.trim().slice(0, 20) ?? "", outline: `${style.outlineStyle} ${style.outlineWidth}` };
  });
  check("keyboard focus uses a solid outline", outline.outline.startsWith("solid") && Number.parseFloat(outline.outline.split(" ")[1]) >= 2, JSON.stringify(outline));
  await desktop.close();

  const phone = await browser.newPage();
  await phone.setViewport({ width: 390, height: 844 });
  await prepare(phone, { reduced: true });
  const phoneFont = await phone.$eval("#question", (element) => getComputedStyle(element).fontSize);
  check("390 short question is 36px", phoneFont === "36px", phoneFont);
  const phoneAsk = await overflow(phone);
  check("390 ask has no horizontal overflow", phoneAsk.scroll <= phoneAsk.client + 1, JSON.stringify(phoneAsk));
  await shot(phone, "phone-ask-390");
  await setQuestion(phone, "手机正位");
  await installDraw(phone, "lowUpright");
  await phone.evaluate(() => {
    window.__steps = [];
    window.__anim = [];
    const note = () => {
      const title = document.querySelector("#ritual-title")?.textContent?.trim() ?? "";
      const act = document.querySelector("#act")?.textContent?.trim() ?? "";
      const status = document.querySelector("#ritual-status")?.textContent?.trim() ?? "";
      const stamp = [title, act, status].filter(Boolean).join(" | ");
      if (stamp && window.__steps.at(-1) !== stamp) window.__steps.push(stamp);
      const shaking = document.querySelector("[data-shaking='true']");
      if (shaking) window.__anim.push(getComputedStyle(shaking).animationName);
    };
    new MutationObserver(note).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await phone.click("button[type='submit']");
  await phone.waitForSelector("#act");
  await clickLabel(phone, "一键作法");
  await phone.waitForFunction(() => ![...document.querySelectorAll("button")].some((button) => button.textContent.includes("一键作法")));
  await phone.waitForSelector("#reading-title", { timeout: 8000 });
  const phoneSteps = await phone.evaluate(() => window.__steps);
  const phoneAnim = await phone.evaluate(() => window.__anim);
  for (const marker of ["摇签筒", "（0/6）", "（1/6）", "（2/6）", "（3/6）", "（4/6）", "（5/6）", "翻开塔罗", "签文已至"]) {
    check(`reduced one-click includes ${marker}`, phoneSteps.some((step) => step.includes(marker)), phoneSteps.join(" > "));
  }
  check("reduced-motion tube animation is none", phoneAnim.includes("none"), phoneAnim.join(","));
  const low = await slip(phone);
  check("phone slip matches the fixed upright draw", low.seal === "下下" && low.title === "下下签·流浪小猫" && low.poem.includes("雷声震屋瓦") && low.advice.includes("新的开始、冒险、天真") && low.summary.includes("塔罗愚者正位"), low.title);
  const phoneRead = await overflow(phone);
  check("390 reading has no horizontal overflow", phoneRead.scroll <= phoneRead.client + 1, JSON.stringify(phoneRead));
  await shot(phone, "phone-reading-low-upright-390");
  await phone.close();

  const narrow = await browser.newPage();
  await narrow.setViewport({ width: 320, height: 800 });
  await prepare(narrow, { reduced: true });
  await setQuestion(narrow, "问".repeat(40));
  const narrowMetrics = await overflow(narrow);
  const narrowFont = await narrow.$eval("#question", (element) => ({
    font: getComputedStyle(element).fontSize,
    mode: element.dataset.length ?? "short",
  }));
  check("320 long question has no horizontal overflow", narrowMetrics.scroll <= narrowMetrics.client + 1 && narrowFont.mode === "long", JSON.stringify({ ...narrowMetrics, ...narrowFont }));
  await shot(narrow, "phone-long-question-320");
  await setQuestion(narrow, "窄屏");
  await installDraw(narrow, "lowUpright");
  await narrow.click("button[type='submit']");
  await narrow.waitForSelector("#act");
  await clickLabel(narrow, "一键作法");
  await narrow.waitForSelector("#reading-title", { timeout: 8000 });
  const narrowRead = await overflow(narrow);
  check("320 reading has no horizontal overflow", narrowRead.scroll <= narrowRead.client + 1, JSON.stringify(narrowRead));
  await shot(narrow, "phone-reading-320");
  await narrow.close();

  const failing = await browser.newPage();
  await failing.setViewport({ width: 1280, height: 800 });
  await prepare(failing, { reduced: true });
  await failing.evaluate(() => {
    localStorage.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await setQuestion(failing, "保存失败仍可读");
  await failing.click("button[type='submit']");
  await failing.waitForSelector("#act");
  await clickLabel(failing, "一键作法");
  await failing.waitForSelector("#reading-title", { timeout: 8000 });
  const failed = await slip(failing);
  check("save failure stays readable and does not claim success", failed.warning.includes("浏览器未能保存签匣，这张签文仍可在本页阅读。") && failed.poem.length > 0 && !failed.body.includes("已保存"), failed.warning);
  await shot(failing, "desktop-save-failure-1280");
  await failing.reload({ waitUntil: "domcontentloaded" });
  await failing.waitForSelector("#question");
  await clickLabel(failing, "签匣");
  const emptyBox = await failing.evaluate(() => document.querySelector("main")?.innerText ?? "");
  check("failed save is absent after reload", emptyBox.includes("签匣还空着"), emptyBox.replace(/\n/g, " ").slice(0, 120));
  await failing.close();

  const corrupt = await browser.newPage();
  await corrupt.setViewport({ width: 1280, height: 800 });
  await prepare(corrupt, { reduced: true });
  await corrupt.evaluate(() => localStorage.setItem("catoracle.history.v1", "{"));
  await corrupt.reload({ waitUntil: "domcontentloaded" });
  await corrupt.waitForSelector("#question");
  const survived = await corrupt.$("#question");
  check("corrupt storage still opens the ask page", !!survived, "");
  await clickLabel(corrupt, "签匣");
  const corruptText = await corrupt.evaluate(() => document.querySelector("main")?.innerText ?? "");
  check("corrupt history is treated as empty", corruptText.includes("签匣还空着"), corruptText.replace(/\n/g, " ").slice(0, 80));
  await clickLabel(corrupt, "问卦");
  await setQuestion(corrupt, "损坏之后仍可问");
  await corrupt.click("button[type='submit']");
  await corrupt.waitForSelector("#act");
  await clickLabel(corrupt, "一键作法");
  await corrupt.waitForSelector("#reading-title", { timeout: 8000 });
  const recovered = await stored(corrupt);
  check("a later save replaces corrupt storage", recovered?.question === "损坏之后仍可问" && recovered?.isDemo === true, recovered?.question ?? "missing");
  await corrupt.close();

  const denied = await browser.newPage();
  await denied.setViewport({ width: 1280, height: 800 });
  await prepare(denied, { reduced: true, denyStorage: true });
  const deniedAsk = await denied.$("#question");
  check("unavailable storage still shows the ask page", !!deniedAsk, "");
  await setQuestion(denied, "存储不可用");
  await denied.click("button[type='submit']");
  await denied.waitForSelector("#act", { timeout: 5000 });
  await clickLabel(denied, "一键作法");
  await denied.waitForSelector("#reading-title", { timeout: 8000 });
  const deniedSlip = await slip(denied);
  check("unavailable storage keeps the current slip readable", deniedSlip.poem.length > 0 && deniedSlip.warning.includes("未能保存") && !deniedSlip.body.includes("已保存"), deniedSlip.warning);
  await shot(denied, "desktop-storage-denied-1280");
  await denied.close();

  const uiRequests = requests.slice();
  const foreign = uiRequests.filter((request) => modelPattern.test(request.url) || (!request.url.startsWith(base) && !request.url.startsWith("data:") && !request.url.startsWith("blob:")));
  check("normal path makes no model or foreign request", foreign.length === 0, foreign.map((item) => item.url).join(" | ") || `${uiRequests.length} same-origin`);

  const probePage = await browser.newPage();
  await probePage.goto(base, { waitUntil: "domcontentloaded" });
  const probe = await probePage.evaluate(async () => {
    const results = [];
    for (const path of ["/api/oracle", "/api/models/test"]) {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ config: { apiKey: "sk-probe-should-not-echo" } }),
      });
      results.push({ path, status: response.status, body: await response.text() });
    }
    return results;
  });
  check("model routes validate incomplete requests and do not echo a key", probe.every((item) => item.status === 400 && !item.body.includes("sk-probe")), JSON.stringify(probe));
  await probePage.close();
} catch (error) {
  check("script finished the scenarios", false, error instanceof Error ? `${error.message}\n${error.stack}` : String(error));
} finally {
  await browser.close();
}

const summary = {
  base,
  commit: process.env.GIT_SHA ?? "",
  node: process.version,
  chrome,
  passed: checks.filter((item) => item.ok).length,
  failed: checks.filter((item) => !item.ok).length,
  checks,
  requestCount: requests.length,
  requests: requests.map((item) => ({ method: item.method, url: item.url })),
  untested: ["真实输入法", "手机软键盘"],
};
writeFileSync(resolve(artifactDir, "verify-local-app.json"), JSON.stringify(summary, null, 2));
const lines = [
  `# 本地页面验收`,
  ``,
  `地址：${base}`,
  `通过 ${summary.passed}，失败 ${summary.failed}。`,
  `未测：真实输入法、手机软键盘。合成事件只在脚本里派发。`,
  ``,
  ...checks.map((item) => `- ${item.ok ? "通过" : "失败"}：${item.name}${item.detail ? `（${item.detail.slice(0, 240)}）` : ""}`),
];
writeFileSync(resolve(artifactDir, "verify-local-app.md"), lines.join("\n"));
if (summary.failed) process.exit(1);
