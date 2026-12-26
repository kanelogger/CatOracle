/**
 * BASE_URL=http://localhost:3000 ARTIFACT_DIR=output/soak node scripts/check-pavilion-soak.mjs
 * Use a running production build. No reload between rounds, no user profile or provider access.
 * Twenty sessions plus one eviction probe. Set SOAK_ROUNDS=60 for a longer run.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import puppeteer from "puppeteer-core";
import { lotByNumber } from "../src/lib/ritual/lots.ts";

const base = new URL(process.env.BASE_URL ?? "http://localhost:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "Use a loopback BASE_URL");
const chrome = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const artifacts = resolve(process.env.ARTIFACT_DIR ?? "output/soak");
const rounds = Number(process.env.SOAK_ROUNDS ?? 20);
assert.ok(Number.isSafeInteger(rounds) && rounds >= 20 && rounds % 5 === 0, "SOAK_ROUNDS must be a multiple of 5, at least 20");
mkdirSync(artifacts, { recursive: true });
const report = {
  start: new Date().toISOString(),
  origin: base.origin,
  block: ["lot", "coins", "tarot", "coins", "tarot"],
  rounds: { lot: 0, coins: 0, tarot: 0 },
  samples: [], errors: [],
  notes: [
    "One document, fresh temporary browser profile, reduced motion, model requests blocked.",
    "All GC checkpoints are in the hall, after closing any detail and unmounting the answer.",
    `Rounds 5–${rounds} sample the same preceding route after warming all three branches. Round ${rounds+1} checks archive eviction.`,
    "JS heap excludes GPU memory. WebGL context requests must stay at zero. Detached sky canvases use weak references only.",
    "Sustained growth is a signal for heap snapshot review, not proof of a leak. Flat samples do not rule one out.",
  ],
};

// Never create a context on a canvas being tested, or hold a sky alive.
function trackContexts() {
  let webglRequests = 0;
  for (const prototype of [HTMLCanvasElement.prototype, globalThis.OffscreenCanvas?.prototype]) {
    if (!prototype) continue;
    const original = prototype.getContext;
    prototype.getContext = function(type, ...args) {
      if (String(type).includes("webgl")) webglRequests++;
      return original.call(this, type, ...args);
    };
  }
  const skies = new Set();
  window.noteSky = () => {
    const canvases = document.querySelectorAll("[data-pavilion] canvas");
    const sky = document.querySelector("[data-answer] canvas");
    if (canvases.length !== 1 || sky !== canvases[0]) return false;
    skies.add(new WeakRef(sky));
    return true;
  };
  window.soakState = () => {
    let detachedSkies = 0;
    for (const ref of skies) {
      const canvas = ref.deref();
      if (!canvas) { skies.delete(ref); continue; }
      if (!canvas.isConnected) detachedSkies++;
    }
    return {
      pageStart: performance.timeOrigin,
      webglRequests, detachedSkies,
      connectedElements: document.getElementsByTagName("*").length,
      attachedCanvases: document.querySelectorAll("[data-pavilion] canvas").length,
      visits: JSON.parse(localStorage.getItem("catoracle.visits.v1") ?? "[]").length,
    };
  };
}

// Never leave Puppeteer handles to retired DOM nodes in the JS heap.
async function wait(page, fn, ...args) {
  const handle = await page.waitForFunction(fn, {}, ...args);
  await handle.dispose();
}
async function click(page, selector) {
  await wait(page, s => {
    const el = document.querySelector(s);
    return !!el && !el.disabled && el.getAttribute("aria-disabled") !== "true" && el.getClientRects().length > 0;
  }, selector);
  await page.click(selector);
}
async function hall(page) {
  await wait(page, () => document.querySelector("[data-pavilion]")?.dataset.screen === "hall" &&
    document.querySelectorAll("[data-wall] button").length === 3 && !document.querySelector("[data-answer],dialog[open]"));
}
async function collect(page, cdp, round) {
  await hall(page);
  // Let React effects, resize observers and closed dialogs retire before each collection.
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await cdp.send("HeapProfiler.collectGarbage");
  }
  const { usedSize, backingStorageSize } = await cdp.send("Runtime.getHeapUsage");
  const { nodes, documents, jsEventListeners } = await cdp.send("Memory.getDOMCounters");
  const state = await page.evaluate(() => window.soakState());
  const sample = {
    round, heapMiB: +(usedSize / 1048576).toFixed(3),
    backingMiB: backingStorageSize == null ? null : +(backingStorageSize / 1048576).toFixed(3),
    nodes, listeners: jsEventListeners, documents, ...state,
  };
  report.samples.push(sample);
  console.log("After GC", sample);
  assert.equal(state.pageStart, report.samples[0].pageStart, "Unexpected document reload invalidated soak");
  assert.equal(state.visits, Math.min(round, 20));
  assert.equal(state.webglRequests, 0, "Unexpected WebGL request");
  assert.equal(state.attachedCanvases, 0, "Reduced-motion hall should have no canvases");
}

const seats = ["lot", "coins", "tarot"];
const details = { coins: "查看六次投掷", tarot: "查看牌义" };
const historyIds = [];
const historyQuestions = [];

async function startReading(page, method, round) {
  const selector = "[data-ask] [data-suggestion]";
  await wait(page, s => document.querySelectorAll(s).length === 3, selector);
  // Cycle through each cat's invitations. Repeated questions must still
  // create distinct visits. Keep a unique typed entry for the eviction probe.
  if (round > rounds) {
    const query = "新的一周，先做哪件事？（" + round + "）";
    await click(page, "[data-ask] [data-write]");
    await wait(page, () => document.activeElement?.id === "question");
    await page.keyboard.sendCharacter(query);
    await wait(page, q => document.querySelector("#question")?.value === q, query);
    await click(page, "[data-ask] [data-begin]");
    return query;
  }
  const slot = report.rounds[method] % 3;
  const choice = await page.waitForFunction((s, i) => {
    const button = document.querySelectorAll(s)[i];
    return button && !button.disabled && button.getClientRects().length ? button : null;
  }, {}, selector, slot);
  try {
    const query = await choice.evaluate(el => el.innerText.trim());
    assert.ok(query, "An invitation is blank");
    await choice.asElement().click();
    return query;
  } finally {
    await choice.dispose();
  }
}

async function roundTrip(page, method, round) {
  await hall(page);
  const seat = "[data-wall] button:nth-of-type(" + (seats.indexOf(method) + 1) + ")";
  await wait(page, s => {
    const button = document.querySelector(s);
    const b = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
  }, seat);
  await page.click(seat);
  const query = await startReading(page, method, round);
  if (method === "lot") {
    await click(page, 'button[aria-label="摇动签筒"]');
    await click(page, 'button[aria-label="向上拖动拾签"]');
  } else if (method === "coins") {
    for (let n = 1; n <= 6; n++) {
      await click(page, '[data-phase="ready"] button[aria-label="向上滑动掷铜钱"]');
      await wait(page, count => document.querySelectorAll("[data-filled=true]").length === count, n);
    }
  } else {
    await click(page, '[data-phase="fan"] [data-tarot-slot="21"]');
    await click(page, '[data-phase="picked"] [data-tarot-slot][data-focused="true"]');
  }
  await wait(page, () => !!document.querySelector("[data-answer] [data-return]") &&
    document.querySelector("[data-answer] canvas")?.width > 300);
  assert.ok(await page.evaluate(() => window.noteSky()), "Expected only the current reading sky");
  const current = await page.evaluate(() => {
    const records = JSON.parse(localStorage.getItem("catoracle.visits.v1") ?? "[]");
    const { isDemo, question, outcome } = records[0];
    return { isDemo, question, method: outcome.method, number: outcome.number, ids: records.map(r => r.id) };
  });
  assert.ok(current.isDemo && current.method === method && current.question === query);
  const id = current.ids[0];
  assert.ok(id && !historyIds.includes(id), "Duplicate or missing id");
  historyIds.unshift(id);
  historyQuestions.unshift(query);
  assert.deepEqual(current.ids, historyIds.slice(0, 20), "Archive duplicates or incorrect eviction");

  if (method === "lot") {
    const paper = "[data-answer] [data-omen]";
    const poem = await page.evaluate(s => {
      const el = document.querySelector(s);
      const interactive = 'button, a[href], [role="button"], [data-passage]';
      return {
        interactive: !!(el.closest(interactive) || el.querySelector(interactive) ||
          document.querySelector('[data-answer] button[aria-label*="签诗"]')),
        lines: [...el.querySelectorAll("span[data-verse]")].map(verse => verse.innerText.trim()),
      };
    }, paper);
    assert.deepEqual(poem, { interactive: false, lines: lotByNumber(current.number).poem });
    await click(page, paper + " span[data-verse]");
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.ok(await page.evaluate(s => !!document.querySelector(s) && !document.querySelector("dialog[open]"), paper),
      "The poem must stay on the answer page without opening a dialog");
  } else {
    await click(page, '[data-answer] button[aria-label^="' + details[method] + '"]');
    if (method === "tarot") {
      const turn = 'dialog[open] [role=group] button[aria-pressed=false]';
      await wait(page, s => !!document.querySelector(s), turn);
      const before = await page.evaluate(s => document.querySelector(s).textContent, turn);
      await page.click(turn);
      await wait(page, (s, label) => document.querySelector(s)?.textContent !== label, turn, before);
    } else {
      const inactive = 'dialog[open] [data-toss][aria-pressed="false"]';
      await wait(page, s => !!document.querySelector(s), inactive);
      const value = await page.evaluate(s => document.querySelector(s).dataset.toss, inactive);
      await page.click(inactive);
      await wait(page, v => document.querySelector('dialog[open] [data-toss][aria-pressed=true]')?.dataset.toss === v, value);
    }
    await click(page, 'dialog[open] button[aria-label="关闭"]');
    await wait(page, () => !document.querySelector("dialog[open]"));
  }
  await click(page, "[data-return]");
  await hall(page);
  assert.equal(await page.evaluate(() => document.querySelectorAll("[data-pavilion] canvas").length), 0,
    "A canvas remained after closing the reading");
  report.rounds[method]++;
  console.log("OK", round, method, method === "lot" ? "poem → hall" : "answer → detail → hall");
}

function trends(samples, start = 5, end = 20) {
  const afterWarmup = samples.filter(s => s.round >= start && s.round <= end);
  return Object.fromEntries(["heapMiB", "backingMiB", "nodes", "listeners", "documents", "connectedElements", "attachedCanvases", "detachedSkies"]
    .map(key => {
      const values = afterWarmup.map(s => s[key]);
      if (values.includes(null)) return [key, null];
      const steps = values.slice(1).map((v, i) => +(v - values[i]).toFixed(3));
      return [key, { [`delta${start}to${end}`]: +(values.at(-1) - values[0]).toFixed(3), perFiveRounds: steps, sustainedIncrease: steps.every(d => d > 0) }];
    }));
}

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--mute-audio"] });
try {
  report.browser = await browser.version();
  const page = await browser.newPage();
  const cdp = await page.createCDPSession();
  page.setDefaultTimeout(12_000);
  await page.setViewport({ width: 1440, height: 900 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.evaluateOnNewDocument(trackContexts);
  page.on("pageerror", e => report.errors.push(e.message));
  await page.setRequestInterception(true);
  page.on("request", req => {
    const url = new URL(req.url());
    if (["http:", "https:"].includes(url.protocol) && (url.origin !== base.origin || url.pathname.startsWith("/api/"))) {
      report.errors.push("Blocked " + url.origin + url.pathname);
      return req.abort();
    }
    return req.continue();
  });
  await page.goto(base.href, { waitUntil: "load", timeout: 35_000 });
  await wait(page, () => !!document.querySelector("[data-wall]")?.style.width);
  await click(page, 'button[aria-label="推门进入上玄月"]');
  await collect(page, cdp, 0);
  async function play(i, method) {
    try {
      await roundTrip(page, method, i);
    } catch (error) {
      report.failedRound = await page.evaluate(() => ({
        pageStart: performance.timeOrigin,
        screen: document.querySelector("[data-pavilion]")?.dataset.screen,
        tosses: document.querySelectorAll("[data-filled=true]").length,
        skyWidth: document.querySelector("[data-answer] canvas")?.width,
        visits: JSON.parse(localStorage.getItem("catoracle.visits.v1") ?? "[]").length,
      })).catch(() => ({}));
      console.error("Failed round", i, method, report.failedRound);
      throw error;
    }
  }
  for (let i = 1; i <= rounds; i++) {
    await play(i, report.block[(i - 1) % 5]);
    if (i % 5 === 0) await collect(page, cdp, i);
  }
  report.trends = trends(report.samples);
  console.log("GC trends (rounds 5–20)", report.trends);
  if (rounds > 20) {
    report.afterEviction = trends(report.samples, 20, rounds);
    console.log("GC trends after archive fills", report.afterEviction);
  }
  await play(rounds + 1, "lot");
  await collect(page, cdp, rounds + 1);
  await click(page, 'button[aria-label="签匣"]');
  await wait(page, () => document.querySelectorAll("dialog[open] [data-visit]").length === 20);
  const labels = await page.evaluate(() => [...document.querySelectorAll("[data-visit] b")].map(el => el.textContent));
  assert.deepEqual(labels, historyQuestions.slice(0, 20), "The archive must show the latest twenty questions in order");
  report.archiveEvictionVerified = true;
  assert.deepEqual(report.errors, []);
  console.log("OK", rounds, "sessions plus eviction check, no model requests");
} catch (error) {
  report.errors.push(error.message);
  throw error;
} finally {
  await browser.close();
  report.end = new Date().toISOString();
  const output = resolve(artifacts, "pavilion-soak.json");
  writeFileSync(output, JSON.stringify(report, null, 2));
  console.log("Saved", output);
}
