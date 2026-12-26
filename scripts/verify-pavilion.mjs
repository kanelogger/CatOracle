/**
 * Run against an existing local server for 上玄月.
 * BASE_URL=http://localhost:3000 node scripts/verify-pavilion.mjs
 * Set ARTIFACT_DIR to capture screenshots. Uses a fresh temporary browser profile.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import puppeteer from "puppeteer-core";
import { lotByNumber, lotInscription } from "../src/lib/ritual/lots.ts";

const base = new URL(process.env.BASE_URL ?? "http://localhost:3000");
const chrome = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const artifacts = process.env.ARTIFACT_DIR;
if (!["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)) {
  throw new Error("BASE_URL must be a local server.");
}
if (artifacts) mkdirSync(artifacts, { recursive: true });

const problems = [];
const gate = '[aria-label="推门进入上玄月"]';
const tube = '[aria-label="上上的签筒"]';
const coins = '[aria-label="玄机的六爻"]';
const tarot = '[aria-label="月见的塔罗牌桌"]';
const methods = ["lot", "coins", "tarot"];
const questions = ["我家猫今天会不会拆家？", "最近适合换工作吗？", "今晚，要不要给他发消息？"];
const customDate = "2024-02-29";
const visits = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("catoracle.visits.v1") ?? "[]"));
const activate = (page, selector, touch) => touch ? page.tap(selector) : page.click(selector);
const today = page => page.evaluate(() => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, "0")).join("-");
});
async function screen(page, phase) {
  await page.waitForSelector(`[data-pavilion][data-screen="${phase}"]`, { visible: true });
  // Ignore the looping lanterns and motes, but don't click through a moving doorway or a fading invitation.
  await page.waitForFunction(() => !document.querySelector("[data-pavilion]").getAnimations({ subtree: true })
    .some(a => a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime)));
}

async function checkLayout(page, stage) {
  // A selected coin line gets a new article on each change. Wait for
  // the last one, including any finite entrance animation on its ancestors.
  await page.waitForFunction(() => {
    const root = document.querySelector('dialog[open]') ?? document.querySelector('[data-answer]');
    if (!root) return true;
    const article = root.querySelector("article");
    if (article && Number(getComputedStyle(article).opacity) < 0.99) return false;
    return !root.getAnimations({subtree:true}).some(a =>
      a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime));
  });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 1, stage + ": content overflows viewport by " + overflow + "px");
  if (artifacts) await page.screenshot({ path: resolve(artifacts, stage + ".png") });
}

async function open(browser, mobile = false, missingLids = false) {
  const page = await browser.newPage();
  if (missingLids) await page.setCacheEnabled(false);
  page.setDefaultTimeout(15_000);
  await page.setViewport(mobile
    ? { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true }
    : { width: 1440, height: 900 });
  if (mobile) {
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    // Make the local day differ from UTC in both morning and evening test runs.
    await page.emulateTimezone(new Date().getUTCHours() < 11 ? "Etc/GMT+12" : "Pacific/Kiritimati");
  }
  page.on("pageerror", err => problems.push(err.message));
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (["http:", "https:"].includes(url.protocol) && (url.origin !== base.origin || url.pathname.startsWith("/api/"))) {
      problems.push("Unexpected network request blocked: " + url.origin + url.pathname);
      return req.abort();
    }
    if (missingLids && url.pathname.endsWith("-lids.webp")) return req.abort();
    return req.continue();
  });
  await page.goto(base.href, { waitUntil: "domcontentloaded", timeout: 40_000 });
  // SSR can paint the gate before its first interactive frame.
  await page.waitForFunction(() => Boolean(document.querySelector("[data-wall]")?.style.width));
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function enter(page, mobile = false) {
  await screen(page, "gate");
  if (mobile) await page.tap(gate);
  else await page.click(gate);
  await screen(page, "hall");
  await page.waitForFunction(() => document.querySelectorAll("[data-wall] button").length === 3);
}

// Click the actual visible button, including when there are hidden mobile variants.
async function label(page, text, scope = "body", touch = false) {
  const button = await page.waitForFunction((label, parent) => {
    return [...document.querySelectorAll(parent + " button")].find((el) => {
      if (!el.getClientRects().length || el.disabled || el.getAttribute("aria-disabled") === "true") return false;
      if (el.closest("[data-wall]")) return false;
      const name = el.getAttribute("aria-label") || el.textContent;
      return name.replace(/\s/g, "").includes(label.replace(/\s/g, ""));
    });
  }, {}, text, scope);
  try {
    if (touch) await button.asElement().tap();
    else await button.asElement().click();
  } finally {
    await button.dispose();
  }
}

async function choose(page, method) {
  const n = methods.indexOf(method) + 1;
  const selector = `[data-wall] button:nth-of-type(${n})`;
  // When returning from the close-up, wait until this cat is back inside the camera.
  await page.waitForFunction((s) => {
    const button = document.querySelector(s);
    if (!button) return false;
    const box = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  }, {}, selector);
  await page.click(selector);
  await screen(page, "ask");
}

async function checkLids(page, method) {
  await page.waitForFunction(expected => {
    const sheets = document.querySelectorAll("[data-portrait] [data-lid] canvas");
    return sheets.length === 2 && [...sheets].every(el => el.dataset.material === expected);
  }, {}, method);
}

async function choices(page, count = 3) {
  await page.waitForSelector("[data-ask] [data-suggestion]", { visible: true });
  assert.equal(await page.$("[data-ask] #question, form[data-ask], [data-ask] form"), null);
  for (const action of ["write", "silent", "calendar"]) {
    await page.waitForSelector("[data-ask] [data-" + action + "]", { visible: true });
  }
  const prompts = await page.$$eval("[data-ask] [data-suggestion]", buttons => buttons.map(el => el.innerText.trim()));
  assert.equal(prompts.length, count);
  assert.equal(new Set(prompts).size, count, "Questions should be distinct");
  assert.ok(prompts.every(Boolean));
  return prompts;
}

async function write(page, mobile = false) {
  await activate(page, "[data-write]", mobile);
  await page.waitForSelector("#question:focus", { visible: true });
}

async function ritual(page, method, question) {
  await screen(page, "ritual");
  await page.waitForSelector({ lot: tube, coins, tarot }[method], { visible: true });
  assert.equal(await page.$eval("[data-pavilion]", el => el.dataset.host), method);
  assert.equal(await page.$eval("[data-screen=ritual] h1", el => el.innerText.trim()), question);
}

async function directQuestion(page, method, mobile = false) {
  const prompts = await choices(page);
  const invite = await page.$eval("[data-ask] h1", el => el.innerText);
  assert.match(invite, { lot: /摇.*签/, coins: /掷.*钱/, tarot: /抽.*牌/ }[method], "Each cat invites a different ritual");
  await checkLayout(page, mobile ? "mobile-ask" : "desktop-" + method + "-invite");
  await cancelSuggestion(page, method, prompts, mobile);
}

async function cancelSuggestion(page, method, prompts, mobile) {
  const saved = await visits(page);
  const greeting = await page.$eval("[data-ask] h1", el => el.innerText);
  const calendar = await page.$eval("[data-calendar]", el => el.innerText);
  // Detect a blank table even if the instrument appears a moment later.
  await page.evaluate(() => {
    const root = document.querySelector("[data-pavilion]");
    window.firstTable = new Promise(resolve => {
      const observer = new MutationObserver(() => {
        if (root.dataset.screen !== "ritual") return;
        observer.disconnect();
        resolve(root.querySelector("main section[data-phase]")?.getAttribute("aria-label"));
      });
      observer.observe(root, { attributes: true, attributeFilter: ["data-screen"] });
    });
  });
  await activate(page, "[data-ask] [data-suggestion]", mobile);
  await ritual(page, method, prompts[0]);
  assert.equal(await page.evaluate(() => window.firstTable),
    { lot: "上上的签筒", coins: "玄机的六爻", tarot: "月见的塔罗牌桌" }[method],
    "The first table render must contain the selected cat's instrument");
  await activate(page, "[data-cancel]", mobile);
  await screen(page, "ask");
  assert.deepEqual(await choices(page, prompts.length), prompts, "Cancel should keep the original group and order");
  assert.equal(await page.$eval("[data-ask] h1", el => el.innerText), greeting);
  assert.equal(await page.$eval("[data-calendar]", el => el.innerText), calendar);
  assert.deepEqual(await visits(page), saved, "A suggested question alone must not add a reading");
  console.log("OK one-step suggestion and cancel", method, mobile ? "touch" : "mouse");
}

async function ask(page, method, mobile = false) {
  const question = questions[methods.indexOf(method)];
  if (!mobile) await checkLids(page, method);
  if (!(await page.$("#question"))) await write(page, mobile);
  await page.waitForSelector("[data-ask] #question", { visible: true });
  const framing = await page.evaluate(() => {
    // Focusing something in the hall used to allow the entire scene to
    // scroll sideways into the excess width of the folded table on WebKit.
    const room = document.querySelector('[data-phase="ask"]');
    const portrait = room.querySelector('[data-portrait]');
    room.scrollLeft = room.scrollWidth;
    return [room.scrollLeft, portrait.getBoundingClientRect().left, portrait.getBoundingClientRect().right-innerWidth];
  });
  assert.ok(framing.every(v => Math.abs(v)<1), "Portrait shifted sideways on " + method + ": " + framing);
  await page.$eval("#question", el => { el.focus(); el.select(); });
  await page.keyboard.type(question);
  assert.equal(await page.$eval("#question", el => el.value), question);
  const submit = "[data-ask] [data-begin]";
  await page.waitForSelector(submit + ":enabled");
  const counter = '[data-counter="' + method + '"]';
  if (mobile) {
    await page.waitForSelector(counter + '[data-ready="true"]', { visible: true });
    const reachable = await page.$eval(counter, (el) => {
      const prop = el.getBoundingClientRect();
      const editor = document.querySelector("#question").getBoundingClientRect();
      const center = document.elementFromPoint(prop.left + prop.width / 2, prop.top + prop.height / 2);
      return el.contains(center) && prop.bottom < editor.top;
    });
    assert.ok(reachable, "The visible table object must stay usable without overlapping the editor");
    await page.tap(counter);
  } else {
    await page.waitForSelector(counter + '[data-ready="true"]', { visible: true });
    await page.click(counter);
  }
  await ritual(page, method, question);
}

async function drag(page, selector, offsets, beforeRelease) {
  const { x, y, width, height } = await page.$eval(selector, el => el.getBoundingClientRect().toJSON());
  const cx = x + width / 2;
  const cy = y + height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (const [dx, dy] of offsets) await page.mouse.move(cx + dx, cy + dy, { steps: 5 });
  if (beforeRelease) await beforeRelease();
  await page.mouse.up();
}

async function answer(page, method, count, prefix = "desktop", question = questions[methods.indexOf(method)], date) {
  await screen(page, "answer");
  await page.waitForSelector("[data-answer]", { visible: true });
  await page.waitForFunction((n) => JSON.parse(localStorage.getItem("catoracle.visits.v1") ?? "[]").length === n, {}, count);
  const records = await visits(page);
  const [record] = records;
  assert.equal(record.outcome.method, method);
  assert.equal(record.question, question);
  assert.equal(record.date, date ?? await today(page));
  assert.equal(record.isDemo, true);
  if (method === "tarot") {
    assert.equal(record.content, "");
    assert.deepEqual(await page.$$eval("[data-answer] [data-card-meaning]", els => els.map(el => el.dataset.cardMeaning)),
      [record.outcome.reversed ? "reversed" : "upright"]);
  } else assert.equal(record.content.split("\n\n").length, 3);
  assert.equal(new Set(records.map(({ id }) => id)).size, count);
  const text = await page.$eval("[data-answer]", el => el.textContent.replace(/\s/g, ""));
  assert.ok(text.includes(record.question), method + ": missing question");
  assert.ok(text.includes(record.date), method + ": missing reading date");
  assert.ok(text.includes(record.content.split("\n\n").at(-1).replace(/\s/g, "")), method + ": saved answer differs from screen");
  await page.waitForSelector("[data-answer] canvas");
  await page.waitForFunction(()=>document.querySelector("[data-answer] canvas").width > 300);
  await checkLayout(page, prefix + "-" + method);
  if (method === "lot") await checkPoem(page, record, prefix.startsWith("mobile"));
  console.log("OK", prefix, method, record.outcome);
  return record;
}

async function back(page) {
  await page.click("[data-return]");
  await screen(page, "hall");
}

async function keyboardAndComposition(page) {
  // A pointer click on the gate and keyboard activation leave different tab origins.
  const start = '[data-wall] button:first-of-type:focus';
  for (let step = 0; step < 16 && !(await page.$(start)); step++) await page.keyboard.press("Tab");
  assert.ok(await page.$(start), "First cat was not keyboard accessible");
  await page.keyboard.down("ArrowRight");
  try {
    await page.waitForSelector('[data-seat="2"] [data-meet]:focus');
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  await page.keyboard.press("Enter");
  await screen(page, "ask");
  assert.equal(await page.$eval("[data-pavilion]", el => el.dataset.host), "tarot");
  await choices(page);
  await page.focus("[data-write]");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#question:focus");
  const client = await page.createCDPSession();
  try {
    await client.send("Input.imeSetComposition", { text: "ni", selectionStart: 2, selectionEnd: 2 });
    await page.keyboard.press("Escape");
    await screen(page, "ask");
    await page.waitForSelector("#question:focus");
    await client.send("Input.imeSetComposition", { text: "", selectionStart: 0, selectionEnd: 0 });
  } finally {
    await client.detach();
  }
  await page.keyboard.press("Escape");
  await screen(page, "ask");
  await choices(page);
  await page.keyboard.press("Escape");
  await screen(page, "hall");
  assert.deepEqual(await visits(page), []);
  console.log("OK Tab + walk + Enter, Escape during IME composition");
}

async function pet(page, mobile = false, screenshot = "desktop") {
  const before = await choices(page);
  if (mobile) {
    assert.equal(await page.$$eval("[data-gaze]", els => els.length), 0, "Reduced motion should omit gaze tracking");
    assert.equal(await page.$$eval("[data-body]", els => els.length), 0, "Reduced motion should omit the portrait rig");
    await page.waitForSelector('[data-pet] [data-hint="true"]', { visible: true });
    assert.equal(await page.$eval("[data-pet] span", el => getComputedStyle(el).opacity), "1");
  }
  const draft = "这件事还没想好";
  if (mobile) await write(page, true);
  else {
    await page.click('[data-counter="lot"]');
    await page.waitForSelector("#question:focus");
    // Capture the gaze after the writing paper has finished unfolding.
    await screen(page, "ask");
  }
  await page.keyboard.sendCharacter(draft);
  assert.equal(await page.$eval("#question", el => el.value), draft);
  if (mobile) await checkLayout(page, "mobile-typing");
  if (!mobile) {
    const eyeActive = visible => {
      const c = document.querySelector('[data-gaze="lot"]');
      return c && c.getContext("2d").getImageData(0,0,c.width,c.height).data.some(v => v !== 0) === visible;
    };
    await page.waitForFunction(eyeActive, {}, true);
    await checkLayout(page, screenshot + "-typing");
    await page.waitForFunction(eyeActive, {}, false);
  }
  await activate(page, "[data-pet]", mobile);
  assert.equal(await page.$eval("[data-pet] span", el => el.dataset.hint), "false");
  if (!mobile) {
    await page.waitForFunction(() => {
      const body = document.querySelector("[data-body]");
      if (!body || body.dataset.body !== "pet") return false;
      const eyes = document.querySelector("[data-gaze]").style.transform;
      const jaw = document.querySelector("[data-muzzle]").style.transform;
      return eyes && jaw && eyes !== jaw;
    });
    await page.waitForFunction(() => document.querySelector('[data-eyes] i canvas')?.getAnimations()
      .some(a => a.effect.getTiming().duration === 820));
    const licking = active => {
      const c = document.querySelector("[data-muzzle]");
      return c && c.getContext("2d").getImageData(0,0,c.width,c.height).data.some(v => v !== 0) === active;
    };
    await page.waitForFunction(licking, {}, true);
    await new Promise(resolve => setTimeout(resolve, 150));
    await checkLayout(page, screenshot + "-pet");
    await page.waitForFunction(licking, {}, false);
  }
  const after = await choices(page, 2);
  assert.notDeepEqual(after, before.slice(0, 2), "Petting the cat should offer new questions");
  await write(page, mobile);
  assert.equal(await page.$eval("#question", el => el.value), draft);
  await activate(page, "[data-choices]", mobile);
  assert.deepEqual(await choices(page, 2), after);
  await write(page, mobile);
  assert.equal(await page.$eval("#question", el => el.value), draft, "Returning to the editor lost the draft");
  console.log("OK new prompts without changing draft", mobile ? "touch" : "mouse");
}

async function missObject(page, area, phase, mobile = false) {
  const before = await visits(page);
  const lines = await page.$$eval(area + " [data-filled=true]", rows => rows.length);
  const { x, y } = await page.$eval(area, el => {
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width * 0.06, y: rect.top + rect.height * 0.32 };
  });
  if (mobile) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.$eval(area, el => el.dataset.phase), phase, "Empty table advanced the ritual");
  assert.equal(await page.$$eval(area + " [data-filled=true]", rows => rows.length), lines);
  assert.deepEqual(await visits(page), before, "Empty table committed a reading");
}

async function drawLot(page) {
  await choose(page, "lot");
  await directQuestion(page, "lot");
  await pet(page);
  await ask(page, "lot");
  await page.waitForSelector(tube + '[data-phase="ready"]');
  await checkLayout(page,"desktop-lot-table");
  await missObject(page, tube, "ready");
  let candidate;
  await drag(page, tube + ' button[aria-label="摇动签筒"]', [[-55, -40], [78, 30], [-52, 14], [45, -30]], async () => {
    const lit = '[data-lot-slot][data-lit="true"]';
    await page.waitForSelector(lit, {visible: true});
    assert.equal(await page.$$eval(lit, nodes => nodes.length), 1);
    candidate = await page.$eval(lit, el => el.dataset.lotSlot);
    await checkLayout(page, "desktop-lot-preview");
  });
  await page.waitForSelector(tube + '[data-phase="pick"]');
  await missObject(page, tube, "pick");
  assert.equal(await page.$eval("[data-drawn-slot]", el => el.dataset.drawnSlot), candidate, "Preview changed on release");
  const selected = await page.$eval("[data-drawn-slot]", el => el.textContent.trim());
  assert.match(selected, /^第[壹贰叁肆伍陆柒捌玖拾佰]{1,3}签$/);
  await drag(page, tube + ' button[aria-label="向上拖动拾签"]', [[0, -95]]);
  const record = await answer(page, "lot", 1);
  assert.equal(lotInscription(record.outcome.number), selected, "the picked stick must match the saved number");
  await back(page);
}

async function checkPoem(page, record, mobile) {
  const saved = await visits(page);
  const paper = "[data-answer] [data-omen]";
  const result = await page.$eval(paper, el => {
    const interactive = 'button, a[href], [role="button"], [data-passage]';
    return {
      interactive: !!(el.closest(interactive) || el.querySelector(interactive) ||
        document.querySelector('[data-answer] button[aria-label*="签诗"]')),
      lines: [...el.querySelectorAll("span[data-verse]")].map(verse => verse.innerText.trim()),
    };
  });
  assert.deepEqual(result, { interactive: false, lines: lotByNumber(record.outcome.number).poem });
  await activate(page, paper + " span[data-verse]", mobile);
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  assert.ok(await page.evaluate(s => !!document.querySelector(s) && !document.querySelector("dialog[open]"), paper),
    "The poem must stay on the answer page without opening a dialog");
  assert.deepEqual(await visits(page), saved, "Reading the poem changed the history");
}

async function inspectCoins(page, record) {
  const saved = await visits(page);
  await page.click('[aria-label="查看六次投掷"]');
  for (let i = 0; i < 6; i++) {
    const key = 'dialog[open] [data-toss="' + (i + 1) + '"]';
    await page.waitForSelector(key, { visible: true });
    await page.click(key);
    await page.waitForSelector(key + '[aria-pressed=true]');
    assert.ok((await page.$eval('dialog[open] article', el => el.innerText)).includes('= ' + record.outcome.lines[i]));
    // Keep the selected line legible while the pointer is still over it.
    await page.hover(key);
    const contrast = await page.$eval(key, el => {
      const luminance = css => {
        const [r,g,b,a = 1] = css.match(/[\d.]+/g).map(Number);
        if (a < 1) return 0;
        const lin = x => x <= 10 ? x/3294.6 : ((x/255 + 0.055)/1.055) ** 2.4;
        return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      };
      const { color, backgroundColor } = getComputedStyle(el);
      return (luminance(backgroundColor) + 0.05) / (luminance(color) + 0.05);
    });
    assert.ok(contrast >= 4.5, "Low contrast on selected toss #" + (i+1));
  }
  await checkLayout(page, "desktop-coins-details");
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { hidden: true });
  assert.deepEqual(await visits(page), saved);
  console.log("OK coins opened and inspected every detail without another draw");
}

async function cast(page) {
  await choose(page, "coins");
  await directQuestion(page, "coins");
  await ask(page, "coins");
  const toss = coins + ' button[aria-label="向上滑动掷铜钱"]';
  await page.waitForSelector(toss);
  await checkLayout(page,"desktop-coins-table");
  await drag(page, toss, [[8, -110]]);
  await page.waitForSelector(coins + ' [data-filled=true]');
  await page.click("[data-cancel]");
  await screen(page, "ask");
  await choices(page);
  await write(page);
  assert.equal(await page.$eval("#question", el => el.value), questions[1]);
  assert.equal((await visits(page)).length, 1, "cancelled cast was saved");
  console.log("OK cancelled one-throw reading");
  await ask(page, "coins");
  const lines = [];
  for (let i = 0; i < 6; i++) {
    await page.waitForSelector(coins + '[data-phase="ready"]');
    if (i === 5) await missObject(page, coins, "ready");
    const grip = coins + ' [data-coin-grip="' + (i % 3) + '"]';
    if (i < 3) await drag(page, grip, [[-12, -126]]);
    else await page.click(grip);
    await page.waitForSelector(coins + '[data-phase="toss"]');
    const status = await page.$eval(coins + ' [role=status] + button', el => el.textContent.replace(/\s/g, ""));
    assert.equal(status, "投掷中" + (i + 1) + "/6");
    await page.waitForFunction((scope, target) => document.querySelectorAll(scope + " [data-filled=true]").length === target, {}, coins, i + 1);
    const visible = await page.$$eval(coins + " [data-filled=true]", rows => rows.map(row => {
      if (row.querySelector("b")) return row.dataset.yang === "true" ? 9 : 6;
      return row.dataset.yang === "true" ? 7 : 8;
    }));
    lines.push(visible.at(-1));
    assert.deepEqual(visible, lines, "a previous line changed during the cast");
    const faces = await page.$$eval(coins + " [data-rest=true]", nodes => nodes.map(node => node.dataset.face));
    assert.equal(faces.length, 3);
    assert.equal(visible.at(-1), 6 + faces.filter(face => face === "head").length, "Line and landed faces disagree");
  }
  const record = await answer(page, "coins", 2);
  assert.deepEqual(record.outcome.lines, lines);
  await inspectCoins(page, record);
  await back(page);
}

async function readTarot(page) {
  await choose(page, "tarot");
  await directQuestion(page, "tarot");
  await ask(page, "tarot");
  const fan = tarot + '[data-phase="fan"]';
  const picked = tarot + '[data-phase="picked"]';
  await page.waitForSelector(fan);
  assert.equal(await page.$$eval(fan + " [data-tarot-slot]:enabled", buttons => buttons.length), 22);
  await checkLayout(page, "desktop-fan");
  await page.focus(fan + ' [data-tarot-slot="10"]');
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await page.waitForSelector(picked + ' [data-tarot-slot="11"][data-focused=true]');
  await label(page, "换一张", tarot);
  await page.waitForSelector(fan);
  await label(page, "重新洗牌", tarot);
  await page.waitForSelector(fan);
  const last = fan + ' [data-tarot-slot="21"]';
  await drag(page, last, [[0, -62]]);
  await page.waitForSelector(picked);
  const card = picked + " [data-focused=true]";
  await page.waitForFunction((s) => !document.querySelector(s).getAnimations().some(a => a.playState === "running"), {}, card);
  const width = await page.$eval(card, el => el.getBoundingClientRect().width);
  await drag(page, card, [[-width * .57, 0]]);
  const record = await answer(page, "tarot", 3);
  assert.deepEqual(await page.$eval("[data-answer] [data-tarot-index]", el => ({
    method: "tarot", index: Number(el.dataset.tarotIndex), reversed: el.dataset.reversed === "true",
  })), record.outcome);
  await back(page);
}

async function restore(page, question = questions[1], mobile = false, expectedTitle) {
  const before = await visits(page);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(document.querySelector("[data-wall]")?.style.width));
  await activate(page, 'button[aria-label="签匣"]', mobile);
  const archive = 'dialog[open][aria-label="签匣"]';
  await page.waitForSelector(archive + " [data-visit]");
  const names = await page.$$eval(archive + " [data-visit] b", els => els.map(el => el.textContent));
  assert.deepEqual(names, before.map(v => v.question));
  const saved = before.find(item => item.question === question);
  assert.ok(saved);
  await label(page, question, archive, mobile);
  await screen(page, "answer");
  if (expectedTitle) assert.equal(await page.$eval("[data-answer] h1", el => el.innerText), expectedTitle);
  const text = await page.$eval("[data-answer]", el => el.textContent);
  assert.ok(text.includes(question) && text.includes(saved.date));
  assert.ok(saved.content.split("\n\n").every(line => text.includes(line)));
  if (saved.outcome.method === "lot") await checkPoem(page, saved, mobile);
  assert.deepEqual(await visits(page), before, "opening an archived visit changed the history");
  await activate(page, "[data-return]", mobile);
  await screen(page, "hall");
  console.log("OK refresh and archive");
}

async function atlas(page) {
  await page.click('button[aria-label="图鉴"]');
  const dialog = 'dialog[open][aria-label="图鉴"]';
  const search = dialog + ' input[aria-label="搜索塔罗牌"]';
  async function checkSides(painting) {
    const read = () => page.$eval(dialog + " article", el => ({
      sides: [...el.querySelectorAll("[data-card-meaning]")].map(p => p.dataset.cardMeaning),
      text: el.querySelector("[data-card-meaning]").innerText,
      keywords: el.querySelector("p").textContent.replace(/^(正位|逆位)\s*/, ""),
      images: [...el.querySelectorAll("[data-tarot-index]")].map(card =>
        [Number(card.dataset.tarotIndex), card.dataset.reversed]),
      buttons: [...el.querySelectorAll("button")].map(button => button.innerText),
      extras: !!el.querySelector("details, dialog, figcaption, h4"),
    }));
    await page.waitForSelector(dialog + ' [data-card-meaning="upright"]');
    const before = await read();
    assert.deepEqual(before.sides, ["upright"]);
    assert.deepEqual(before.images, painting);
    assert.deepEqual(before.buttons, ["正位", "逆位"]);
    assert.equal(before.extras, false);
    await page.click(dialog + ' [role="group"] button[aria-pressed="false"]');
    await page.waitForSelector(dialog + ' [data-card-meaning="reversed"]');
    const after = await read();
    assert.notEqual(after.text, before.text);
    assert.notEqual(after.keywords, before.keywords);
    assert.deepEqual(after, { ...before, sides: ["reversed"], text: after.text, keywords: after.keywords });
  }
  await page.waitForSelector(search);
  const cards = "dialog[open] [data-thumb]";
  assert.equal(await page.$$eval(cards, els => els.length), 22);
  await page.click(dialog + ' [aria-label="牌组"] button[aria-pressed="false"]');
  await page.waitForSelector(dialog + ' [data-thumb="22"]');
  assert.equal(await page.$$eval(cards, els => els.length), 56);
  await page.click(dialog + ' [data-thumb="22"]');
  await checkSides([]);
  await page.click(dialog + ' button[aria-label="上一张"]');
  await page.waitForFunction(() => document.querySelector("dialog[open] h2")?.textContent.includes("星币国王"));
  await page.click(dialog + ' button[aria-label="下一张"]');
  await page.waitForFunction(() => document.querySelector("dialog[open] h2")?.textContent.includes("权杖"));
  await page.click(dialog + " nav > button");
  await page.waitForSelector(search);
  await page.type(search, "月亮");
  await page.waitForFunction((s) => document.querySelectorAll(s).length === 1, {}, cards);
  await page.click('dialog[open] [data-thumb="18"]');
  await checkSides([[18, "false"]]);
  const illustration = dialog + ' [data-tarot-index="18"][data-reversed="false"] img';
  await page.waitForSelector(illustration, { visible: true });
  await page.$eval(illustration, async image => {
    await image.decode();
    await Promise.allSettled(image.parentElement.getAnimations().map(animation=>animation.finished));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if (!image.naturalWidth || !image.clientWidth) throw Error("Missing Moon artwork");
  });
  await checkLayout(page, "desktop-atlas-reversed");
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { hidden: true });
  assert.equal((await visits(page)).length, 3);
  console.log("OK atlas navigation and upright/reversed meanings with fixed artwork");
}

async function touchReading(page) {
  await checkLayout(page,"mobile-gate");
  await enter(page, true);
  await checkLayout(page,"mobile-hall");
  await label(page, "月见 · 塔罗", "[data-pavilion] [data-phase=hall]", true);
  await page.tap('[data-seat="2"] [data-meet]');
  await screen(page, "ask");
  await directQuestion(page, "tarot", true);
  await page.tap('[data-counter="tarot"]');
  await page.waitForSelector("#question:focus", { visible: true });
  await page.tap("[data-choices]");
  await screen(page, "ask");
  assert.equal(await page.$("#question"), null);
  await pet(page, true);
  await ask(page, "tarot", true);
  await page.waitForSelector(tarot + '[data-phase="fan"]');
  await checkLayout(page, "mobile-fan");
  await page.tap(tarot + ' [data-hot=true]');
  await page.waitForSelector(tarot + '[data-phase="picked"]');
  await page.tap(tarot + ' [data-focused=true]');
  const saved = await answer(page, "tarot", 4, "mobile");
  await page.tap('[data-answer] button[aria-label^="查看牌义"]');
  const group = 'dialog[open][aria-label="塔罗牌义"] [role=group]';
  await page.waitForSelector(group + ' button[aria-pressed=true]');
  const side = await page.$eval(group + ' button[aria-pressed=true]', el => el.textContent);
  assert.equal(side, saved.outcome.reversed ? "逆位" : "正位");
  await checkLayout(page, "mobile-reading-card");
  console.log("OK touch-only reading and reduced motion");
}

async function selectLeapDay(page, screenshot) {
  await page.tap("[data-calendar]");
  const dateInput = "[data-ask] input[type=date]";
  await page.waitForSelector(dateInput, { visible: true });
  const local = await today(page);
  assert.notEqual(local, new Date().toISOString().slice(0, 10));
  assert.equal(await page.$eval(dateInput, el => el.value), local, "Default date should use the browser's time zone");
  await page.$eval(dateInput, (input, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, customDate);
  await checkLayout(page, screenshot);
  await page.tap("[data-calendar]");
  await page.waitForSelector(dateInput, { hidden: true });
  assert.equal(await page.$eval("[data-calendar]", el => el.innerText.trim()), customDate);
}

async function silentReading(page) {
  await enter(page, true);
  await label(page, "上上 · 摇签", "[data-pavilion] [data-phase=hall]", true);
  await page.tap('[data-seat="0"] [data-meet]');
  await screen(page, "ask");
  const prompts = await choices(page);
  assert.match(prompts[0], /今天.*运势/);
  await checkLayout(page, "mobile-lot-invite");
  await selectLeapDay(page, "mobile-calendar");
  assert.equal((await choices(page))[0], prompts[0].replace("今天", "那天"));
  const draft = "暂时不想说的心事";
  await write(page, true);
  await page.keyboard.sendCharacter(draft);
  await page.tap("[data-choices]");
  await page.tap("[data-silent]");
  await ritual(page, "lot", "心中默念");
  await missObject(page, tube, "ready", true);
  await page.tap(tube + ' button[aria-label="摇动签筒"]');
  await page.waitForSelector(tube + '[data-phase="pick"]');
  await missObject(page, tube, "pick", true);
  await page.tap(tube + ' button[aria-label="向上拖动拾签"]');
  const record = await answer(page, "lot", 5, "mobile-silent", "心中默念", customDate);
  assert.ok(!JSON.stringify(record).includes(draft), "The silent reading saved the unsubmitted draft");
  await restore(page, "心中默念", true);
  console.log("OK local date, alternate date, touch-only silent reading and saved history");
}

async function meetXuanji(page) {
  await label(page, "玄机 · 六爻", "[data-pavilion] [data-phase=hall]", true);
  await page.tap('[data-seat="1"] [data-meet]');
  await screen(page, "ask");
  return choices(page);
}

async function castByTouch(page, question, count, date) {
  await ritual(page, "coins", question);
  for (let i = 0; i < 6; i++) {
    await page.waitForSelector(coins + '[data-phase="ready"]');
    if (i === 5) await missObject(page, coins, "ready", true);
    const grip = coins + ' [data-coin-grip="' + (i % 3) + '"]';
    if (i < 3) {
      const { x, y } = await page.$eval(grip, el => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      const finger = await page.touchscreen.touchStart(x, y);
      await finger.move(x, y - 85);
      await finger.end();
    } else await page.tap(grip);
    await page.waitForFunction((scope, target) => document.querySelectorAll(scope + " [data-filled=true]").length === target, {}, coins, i + 1);
  }
  const saved = await answer(page, "coins", count, date ? "mobile-dated" : "mobile", question, date);
  assert.equal(saved.outcome.lines.length, 6);
  return saved;
}

async function touchCoins(page) {
  const prompts = await meetXuanji(page);
  await checkLayout(page, "mobile-coins-invite");
  await page.tap("[data-pet]");
  const changed = await choices(page, 2);
  assert.notDeepEqual(changed, prompts.slice(0, 2));
  await page.tap("[data-suggestion]");
  await castByTouch(page, changed[0], 6);
  await page.tap("[data-return]");
  await screen(page, "hall");
  console.log("OK pet suggestion, three touch targets and blank tap before last throw");
}

async function datedCoins(page) {
  const before = await visits(page);
  const initial = await meetXuanji(page);
  await selectLeapDay(page, "mobile-coins-calendar");
  const prompts = await choices(page);
  assert.notDeepEqual(prompts, initial, "Changing the date should update date-sensitive suggestions");
  const relative = /今天|今日|今晚|明天|明晚|现在|今年|最近|这周|本周|本月|这个月/;
  for (const prompt of prompts) assert.doesNotMatch(prompt, relative, "Alternate date: " + prompt);

  // Only the cat's prompts should change. Preserve the player's own wording verbatim.
  const draft = "明天要和同事聊聊吗？";
  await write(page, true);
  await page.keyboard.sendCharacter(draft);
  await page.tap("[data-pet]");
  const changed = await choices(page, 2);
  assert.notDeepEqual(changed, prompts.slice(0, 2));
  for (const prompt of changed) assert.doesNotMatch(prompt, relative, "After petting: " + prompt);
  await cancelSuggestion(page, "coins", changed, true);
  assert.equal(await page.$eval("[data-calendar]", el => el.innerText.trim()), customDate);
  await checkLayout(page, "mobile-coins-returned");
  await write(page, true);
  assert.equal(await page.$eval("#question", el => el.value), draft, "Cancel lost or rewrote the draft");
  await page.tap("[data-choices]");
  assert.deepEqual(await choices(page, 2), changed);
  await label(page, changed[1], "[data-ask]", true);
  const saved = await castByTouch(page, changed[1], before.length + 1, customDate);
  assert.ok(!JSON.stringify(saved).includes(draft));
  assert.deepEqual((await visits(page)).slice(1), before);
  const title = await page.$eval("[data-answer] h1", el => el.innerText);
  assert.ok(title.trim());
  await restore(page, changed[1], true, title);
  console.log("OK dated suggestions, cancel keeps pet group and draft, second question saved and reopened");
}

// Puppeteer creates and removes its own temporary profile. Don't point it at the user's browser.
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 30_000 });
let active;
try {
  active = await open(browser);
  assert.deepEqual(await visits(active), []);
  await checkLayout(active, "desktop-gate");
  await enter(active);
  await checkLayout(active, "desktop-hall");
  await keyboardAndComposition(active);
  await drawLot(active);
  await cast(active);
  await readTarot(active);
  await restore(active);
  await atlas(active);
  await active.close();
  active = await open(browser, true);
  await touchReading(active);
  await active.close();
  active = await open(browser, false, true);
  await enter(active);
  await choose(active, "lot");
  await checkLids(active, "local");
  await pet(active, false, "fallback");
  assert.equal((await visits(active)).length, 4, "Petting alone added a reading");
  console.log("OK missing eyelid texture retains blink, pet and question draft");
  await active.close();
  active = await open(browser, true);
  await silentReading(active);
  await touchCoins(active);
  await datedCoins(active);
  assert.deepEqual(problems, [], "uncaught errors or blocked requests");
  console.log("OK no page errors or network model requests");
} catch (error) {
  if (artifacts && active && !active.isClosed()) {
    await active.screenshot({ path: resolve(artifacts, "failure.png") }).catch(() => {});
  }
  if (problems.length) console.error(problems);
  throw error;
} finally {
  if (active && !active.isClosed()) await active.close().catch(() => {});
  await browser.close();
}
