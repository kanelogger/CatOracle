/**
 * Run against a local server for 上玄月. No provider or API requests leave the page.
 * BASE_URL=http://localhost:3000 node scripts/verify-consult-ui.mjs
 */
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const base = new URL(process.env.BASE_URL ?? "http://localhost:3000");
const chrome = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "Use a loopback BASE_URL");
const token = "fake-key-for-pavilion-ui-only";
const name = "Mock Pavilion";
const privateDraft = "先写下但决定不发送的草稿";
const initial = "一支竹签落在桌上。";
const extra = "\n\n猫在看你。\n\n留一个纸箱给它吧。";
const unfinished = "刚写到这里，上上抬起了爪子。";
const unavailable = "模拟服务暂时没有回应。";
const problems = [];
const dialog = 'dialog[open][aria-label="请神"]';
const archive = 'dialog[open][aria-label="签匣"]';

// A normal intercepted HTTP response arrives all at once. Hold a real browser
// ReadableStream open until the test sees the first words or presses 停笔.
async function intercept(page) {
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (["http:", "https:"].includes(url.protocol) &&
        (url.origin !== base.origin || url.pathname.startsWith("/api/"))) {
      problems.push("Unexpected network request blocked: " + url.origin + url.pathname);
      return req.abort();
    }
    return req.continue();
  });
  await page.evaluateOnNewDocument((fixture) => {
    if (location.origin !== fixture.origin) return;
    const realFetch = window.fetch.bind(window);
    const mock = window.consultCheck = { calls: [], aborted: 0 };
    window.fetch = async (input, options) => {
      const url = new URL(input instanceof Request ? input.url : input, location.href);
      if (url.origin !== location.origin || url.pathname !== "/api/consult") return realFetch(input, options);
      const { config, outcome, question, date } = JSON.parse(options.body);
      const mode = mock.calls.length;
      mock.calls.push({
        question, date,
        outcome,
        valid: options.method === "POST" && options.signal instanceof AbortSignal &&
          config.apiKey === fixture.token && !!config.model && !!config.baseUrl &&
          !options.body.includes(fixture.privateDraft),
      });
      if (mode === 1) return Response.json({ error: fixture.unavailable }, { status: 503 });
      if (mode > 2) throw Error("Unexpected extra consultation");
      const encoder = new TextEncoder();
      const frame = (data) => encoder.encode(JSON.stringify(data) + "\n");
      const body = new ReadableStream({
        start(controller) {
          const first = frame({ content: mode === 0 ? fixture.initial : fixture.unfinished });
          // Break the first Chinese character between transport chunks.
          controller.enqueue(first.slice(0, 13));
          controller.enqueue(first.slice(13));
          if (mode === 0) {
            mock.complete = () => {
              controller.enqueue(frame({ content: fixture.extra }));
              controller.enqueue(frame({ done: true }));
              controller.close();
            };
          } else {
            options.signal.addEventListener("abort", () => {
              mock.aborted++;
              controller.error(options.signal.reason);
            }, { once: true });
          }
        },
      });
      return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8" } });
    };
  }, { origin: base.origin, token, initial, extra, unfinished, unavailable, privateDraft });
}

async function click(page, selector) {
  await page.waitForSelector(selector, { visible: true });
  await page.click(selector);
}

async function records(page) {
  const state = await page.evaluate(key => ({
    leaked: [localStorage, sessionStorage].some(storage => Object.values(storage).some(v => v.includes(key))),
    visits: JSON.parse(localStorage.getItem("catoracle.visits.v1") ?? "[]"),
  }), token);
  assert.equal(state.leaked, false, "a session-only credential reached browser storage");
  return state.visits;
}

async function configure(page) {
  await click(page, 'button[aria-label="请神"]');
  const field = dialog + ' input[name="apiKey"]';
  await page.waitForSelector(field, { visible: true });
  assert.equal(await page.$eval(dialog + ' input[type="checkbox"]', el => el.checked), false);
  await page.type(field, token);
  await page.$eval(dialog + ' input[name="name"]', el => { el.focus(); el.select(); });
  await page.keyboard.type(name);
  await click(page, dialog + ' button[type="submit"]');
  await page.waitForSelector(dialog, { hidden: true });
  await page.waitForFunction(title => document.querySelector("[data-config-toast]")?.innerText.includes("当前使用「" + title + "」"), {}, name);
  assert.deepEqual(await records(page), []);
}

async function ask(page, n) {
  const seat = '[data-wall] button[aria-label="上上 · 摇签"]';
  await page.waitForFunction((selector) => {
    const el = document.querySelector(selector);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  }, {}, seat);
  await page.click(seat);
  const suggestion = "[data-ask] [data-suggestion]";
  await page.waitForSelector(suggestion, { visible: true });
  assert.ok(await page.$eval("[data-ask]", (menu, model) => menu.innerText.includes(model), name));
  const today = await page.evaluate(() => {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(v => String(v).padStart(2, "0")).join("-");
  });
  let question;
  if (n === 0) {
    question = await page.$eval(suggestion, el => el.innerText.trim());
    assert.ok(question);
    await click(page, suggestion);
  } else {
    await click(page, "[data-ask] [data-write]");
    await page.waitForSelector("#question:focus", { visible: true });
    await page.$eval("#question", el => el.select());
    if (n === 1) {
      question = "周末要不要出门？";
      await page.keyboard.type(question);
      await page.keyboard.press("Enter");
    } else {
      // A private draft may still be in memory when the guest switches to
      // silent mode. Only the placeholder may be sent or archived.
      question = "心中默念";
      await page.keyboard.type(privateDraft);
      assert.equal(await page.$eval("#question", el => el.value), privateDraft);
      await page.keyboard.press("Escape");
      await click(page, "[data-ask] [data-silent]");
    }
  }
  await click(page, 'button[aria-label="摇动签筒"]');
  assert.equal(await page.evaluate(() => window.consultCheck.calls.length), n, "Consultation started before picking a stick");
  await click(page, 'button[aria-label="向上拖动拾签"]');
  await page.waitForFunction((count) => window.consultCheck.calls.length === count, {}, n + 1);
  const call = await page.evaluate(() => window.consultCheck.calls.at(-1));
  assert.ok(call.valid);
  assert.equal(call.question, question);
  assert.equal(call.date, today);
  assert.equal(call.outcome.method, "lot");
  if (n !== 1) {
    await page.waitForFunction((text) => {
      const article = document.querySelector("[data-answer] article");
      return article && getComputedStyle(article).opacity === "1" && article.innerText.includes(text);
    }, {}, n === 0 ? initial : unfinished);
    assert.equal((await records(page)).length, n, "the unfinished stream was saved too early");
    const stop = await page.waitForSelector("[data-answer] article button", { visible: true });
    assert.equal((await stop.evaluate(el => el.innerText)).trim(), "停笔");
    if (n === 0) await page.evaluate(() => window.consultCheck.complete());
    else await stop.click();
  }
  await page.waitForSelector("[data-answer] [data-return]", { visible: true });
  const text = await page.$eval("[data-answer] article", el => el.innerText);
  const saved = await records(page);
  assert.equal(saved.length, n + 1);
  const record = saved[0];
  assert.equal(record.question, question);
  assert.equal(record.date, today);
  assert.ok(!JSON.stringify(saved).includes(privateDraft), "private question leaked to the archive");
  assert.deepEqual(record.outcome, call.outcome);
  assert.equal(record.isDemo, n === 1);
  assert.equal(record.partial === true, n === 2);
  assert.equal(record.modelName, n === 1 ? "本地示例" : name);
  assert.ok(record.content.split("\n\n").every(line => text.includes(line)));
  if (n === 0) {
    assert.equal(record.content, initial + extra);
    assert.ok(text.includes(name) && !text.includes("部分内容"));
    console.log("OK streamed two chunks and kept the complete reading");
  } else if (n === 1) {
    assert.ok(text.includes(unavailable) && text.includes("本地示例 · 未调用模型"));
    assert.ok(record.content.includes("第 " + call.outcome.number + " 签"));
    console.log("OK model failure retained the same draw as a labeled local example");
  } else {
    assert.equal(await page.evaluate(() => window.consultCheck.aborted), 1);
    assert.equal(record.content, unfinished);
    assert.ok(text.includes("已停笔") && text.includes("部分内容"));
    console.log("OK stopped after a visible fragment and saved only that fragment");
  }
  await page.click("[data-return]");
}

async function restore(page) {
  const before = await records(page);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!document.querySelector("[data-wall]")?.style.width);
  await click(page, 'button[aria-label="请神"]');
  const key = dialog + ' input[name="apiKey"]';
  await page.waitForSelector(key);
  assert.equal(await page.$eval(key, el => el.value.length), 0, "session-only key survived refresh");
  await click(page, dialog + ' button[aria-label="关闭"]');
  for (const [i, visit] of before.entries()) {
    await click(page, 'button[aria-label="签匣"]');
    const selector = archive + " [data-visit]";
    await page.waitForSelector(selector);
    const rows = await page.$$(selector);
    assert.equal(rows.length, before.length);
    const row = await rows[i].evaluate(el => el.innerText);
    assert.ok(row.includes(visit.question) && row.includes(visit.modelName));
    assert.equal(row.includes("部分内容"), !!visit.partial);
    await rows[i].click();
    await page.waitForSelector("[data-answer] [data-return]", { visible: true });
    const text = await page.$eval("[data-answer] article", el => el.innerText);
    assert.ok(visit.content.split("\n\n").every(line => text.includes(line)));
    assert.equal(text.includes("部分内容"), !!visit.partial);
    await page.click("[data-return]");
  }
  assert.equal(await page.evaluate(() => window.consultCheck.calls.length), 0, "reopening a visit contacted the model");
  assert.deepEqual(await records(page), before);
  console.log("OK restored all three readings and found no persisted key");
}

// Puppeteer manages a temporary profile. No user profile, provider keys or real model calls.
const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(15_000);
  page.on("pageerror", err => problems.push(err.message));
  await page.setViewport({ width: 1440, height: 900 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await intercept(page);
  await page.goto(base.href, { waitUntil: "domcontentloaded", timeout: 40_000 });
  await page.waitForFunction(() => !!document.querySelector("[data-wall]")?.style.width);
  await configure(page);
  await click(page, '[aria-label="推门进入上玄月"]');
  for (let i = 0; i < 3; i++) await ask(page, i);
  await restore(page);
  assert.deepEqual(problems, []);
  console.log("OK mock UI checks passed without requests to any API or provider");
} finally {
  await browser.close();
}
