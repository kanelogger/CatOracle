/**
 * Start the server separately. Run BASE_URL=http://localhost:3000 node scripts/profile-pavilion.mjs
 * Cold = new Chrome browser context, warm = another navigation in that context.
 * This measures browser rAF and observed canvas draw intervals, not display/GPU timings.
 * Mobile is a touch viewport on this computer, not a physical phone or CPU throttling.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import puppeteer from "puppeteer-core";

const base = new URL(process.env.BASE_URL ?? "http://localhost:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "Use a loopback BASE_URL");
const artifacts = resolve(process.env.ARTIFACT_DIR ?? "output/profile-pavilion");
const chrome = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const report = {
  started: new Date().toISOString(), origin: base.origin, runs: [], errors: [],
  notes: [
    "Fresh browser context then repeat navigation with browser caching enabled. Server and OS caches are not reset.",
    "Mobile viewport emulation only. No CPU or network throttling. Timings include instrumentation and automation.",
    "rAF intervals are browser ticks. Sky, face detail and body canvas paints are grouped by tick. The body is sampled separately at a lower rate. CSS and GPU presentation are not measured.",
    "Heap is JS memory after explicit GC, excluding GPU memory. One revisit does not establish leak freedom.",
    "Audio is sampled immediately before the Web Audio destination. HTML media events alone do not verify a waveform. Chrome is muted.",
    "cold.enableSound captures this page's first sound click. clickMs spans capture to bubble, contextMs times the constructor, and firstSignalMs is the first analyser observation after the click, not speaker latency. Only desktop starts in a new browser process.",
  ],
};
mkdirSync(artifacts, { recursive: true });

function instrument() {
  let tick = 0;
  let active;
  let webglRequests = 0;
  for (const prototype of [HTMLCanvasElement.prototype, globalThis.OffscreenCanvas?.prototype]) {
    if (!prototype) continue;
    const original = prototype.getContext;
    prototype.getContext = function(type, ...args) {
      if (String(type).includes("webgl")) webglRequests++;
      return original.call(this, type, ...args);
    };
  }
  function frame(t) {
    tick = t;
    active?.raf.push(t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // Keep CPU attribution apart from the rAF clock. A slow animation frame
  // can span several callbacks and a long rAF gap need not block the CPU.
  const longFrames = PerformanceObserver.supportedEntryTypes.includes("long-animation-frame");
  if (longFrames) {
    new PerformanceObserver(list => {
      for (const f of list.getEntries()) {
        if (!active || f.startTime < active.start) continue;
        active.longFrames.push({
          at: Math.round(f.startTime - active.start), duration: Math.round(f.duration),
          blocking: Math.round(f.blockingDuration), render: Math.round(f.renderStart ? f.startTime + f.duration - f.renderStart : 0),
          scripts: f.scripts.map(s => ({
            origin: s.sourceURL?.split("/").at(-1), call: s.sourceFunctionName, duration: Math.round(s.duration),
          })),
        });
      }
    }).observe({ type: "long-animation-frame" });
  }
  for (const name of ["drawImage", "putImageData"]) {
    const fn = CanvasRenderingContext2D.prototype[name];
    CanvasRenderingContext2D.prototype[name] = function(...args) {
      if (active && this.canvas.isConnected) {
        const times = this.canvas.hasAttribute("data-body") ? active.body :
          this.canvas.closest("[data-answer]") ? active.sky : this.canvas.closest("[data-eyes]") ? active.eyes : null;
        if (times && times.at(-1) !== tick) times.push(tick);
      }
      return fn.apply(this, args);
    };
  }

  // A single unity-through analyser per destination. Preserve connect/disconnect semantics.
  const outputs = new WeakMap(), probes = new Set(), media = new WeakSet();
  const { connect, disconnect } = AudioNode.prototype;
  AudioNode.prototype.connect = function (target, ...ports) {
    if (target !== this.context.destination) return connect.call(this, target, ...ports);
    let analyser = outputs.get(target);
    if (!analyser) {
      analyser = this.context.createAnalyser();
      analyser.fftSize = 2048;
      connect.call(analyser, target);
      outputs.set(target, analyser);
      probes.add(new WeakRef(analyser));
    }
    connect.call(this, analyser, ...ports);
    return target;
  };
  AudioNode.prototype.disconnect = function (...args) {
    if (outputs.has(args[0])) args[0] = outputs.get(args[0]);
    return disconnect.apply(this, args);
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    if (!media.has(this)) {
      media.add(this);
      this.addEventListener("playing", () => {
        if (active && !this.muted && this.volume > 0) active.audio.playingEvents++;
      });
    }
    return play.apply(this, args);
  };
  const data = new Float32Array(2048);
  setInterval(() => {
    if (!active) return;
    for (const ref of probes) {
      const analyser = ref.deref();
      if (!analyser || analyser.context.state === "closed") { probes.delete(ref); continue; }
      if (analyser.context.state !== "running") continue;
      analyser.getFloatTimeDomainData(data);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v));
      active.audio.samples++;
      if (peak > 0.0001) {
        active.audio.activeSamples++;
        if (active.clickAt != null) active.firstSignalMs ??= performance.now() - active.clickAt;
      }
      active.audio.peak = Math.max(active.audio.peak, peak);
    }
  }, 16);

  window.pavilionProfile = {
    begin(name) {
      active = {
        start: performance.now(), raf: [], eyes: [], sky: [], body: [], longFrames: longFrames ? [] : null,
        audio: { peak: 0, activeSamples: 0, samples: 0, playingEvents: 0 },
      };
      if (name !== "cold.enableSound") return;
      const sample = active;
      const NativeContext = window.AudioContext;
      // Observe the real constructor, without constructing or resuming one
      // before the click. Keep the first measurement even if the app retries.
      window.AudioContext = class extends NativeContext {
        constructor(...args) {
          const start = performance.now();
          super(...args);
          sample.contextMs ??= performance.now() - start;
        }
      };
      sample.restore = () => { window.AudioContext = NativeContext; };
      window.addEventListener("click", () => { sample.clickAt = performance.now(); }, { capture: true, once: true });
      window.addEventListener("click", () => { sample.clickMs = performance.now() - sample.clickAt; }, { once: true });
      // Record at least one frame BEFORE dispatch. Otherwise the blocking
      // constructor can fit ahead of the first two samples and disappear.
      return new Promise(resolve => requestAnimationFrame(resolve));
    },
    end() {
      const result = active;
      active = null;
      result.restore?.();
      delete result.restore;
      result.ms = performance.now() - result.start;
      result.assets = performance.getEntriesByType("resource")
        .filter(r => r.startTime >= result.start)
        .map(r => ({ file: new URL(r.name).pathname.split("/").at(-1), bytes: r.transferSize, ms: Math.round(r.duration) }));
      return result;
    },
    state() {
      const canvases = [...document.querySelectorAll("[data-pavilion] canvas")];
      return {
        screen: document.querySelector("[data-pavilion]")?.dataset.screen,
        host: document.querySelector("[data-pavilion]")?.dataset.host,
        webglRequests,
        reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
        covered: !!document.querySelector("dialog[open]"),
        canvases: canvases.map(el => ({
          width: el.width, height: el.height,
          kind: el.hasAttribute("data-body") ? "body" : el.hasAttribute("data-pendant") ? "pendant" : el.hasAttribute("data-muzzle") ? "muzzle" : el.hasAttribute("data-gaze") ? "gaze" : el.hasAttribute("data-reflection") ? "reflection" :
            el.closest("[data-eyes]") ? "eye" : el.closest("[data-answer]") ? "sky" : "unknown",
          visible: el.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
        })),
      };
    },
  };
}

function checkCanvases(state, stage) {
  assert.equal(state.webglRequests, 0, stage + ": unexpected WebGL request");
  const eyes = state.canvases.filter(c => c.kind === "eye").length;
  const reflections = state.canvases.filter(c => c.kind === "reflection").length;
  const gaze = state.canvases.filter(c => c.kind === "gaze").length;
  const mouth = state.canvases.filter(c => c.kind === "muzzle").length;
  const pendants = state.canvases.filter(c => c.kind === "pendant").length;
  const bodies = state.canvases.filter(c => c.kind === "body").length;
  const skies = state.canvases.filter(c => c.kind === "sky").length;
  assert.equal(state.canvases.length, eyes + skies + reflections + gaze + mouth + pendants + bodies, stage + ": unexpected canvas in pavilion");
  assert.equal(skies, Number(state.screen === "answer"), stage + ": missing or lingering answer canvas");
  const mayBlink = !state.reduced && !state.covered && ["hall", "ask"].includes(state.screen);
  const portraits = mayBlink ? (state.screen === "hall" ? 3 : 1) : 0;
  assert.equal(eyes, portraits * 2, stage + ": unexpected number of eye strips");
  assert.equal(reflections, portraits, stage + ": unexpected number of reflected lights");
  assert.equal(gaze, portraits, stage + ": one gaze canvas is required per active portrait");
  assert.equal(mouth, Number(mayBlink && state.screen === "ask"), stage + ": stray muzzle");
  assert.equal(bodies, Number(mayBlink && state.screen === "ask"), stage + ": stray body canvas");
  assert.equal(pendants, Number(mayBlink && state.host === "coins" && state.screen === "ask"), stage + ": stray jade pendant");
}

const round = n => Math.round(n * 100) / 100;
function summarize(times) {
  const intervals = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
  const percentile = p => intervals.length ? round(intervals[Math.ceil(intervals.length * p) - 1]) : null;
  return { frames: times.length, p50: percentile(.5), p95: percentile(.95), max: percentile(1), over50: intervals.filter(n => n > 50).length };
}

async function profile(browser, mobile) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const cdp = await page.createCDPSession();
  const device = mobile ? "mobile-emulated" : "desktop";
  const viewport = mobile ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true }
    : { width: 1440, height: 900, deviceScaleFactor: 1 };
  const run = { device, viewport, loads: {}, stages: {}, memory: {} };
  report.runs.push(run);
  page.setDefaultTimeout(10_000);
  page.on("pageerror", error => report.errors.push(error.message));
  await page.setViewport(viewport);
  await page.evaluateOnNewDocument(instrument);
  await page.setRequestInterception(true);
  await page.setCacheEnabled(true);
  page.on("request", req => {
    const url = new URL(req.url());
    if (["http:", "https:"].includes(url.protocol) && (url.origin !== base.origin || url.pathname.startsWith("/api/"))) {
      report.errors.push("Blocked unexpected request to " + url.origin + url.pathname);
      return req.abort();
    }
    return req.continue();
  });

  async function measure(name, act, tailMs) {
    await page.evaluate(stage => window.pavilionProfile.begin(stage), name);
    await act();
    const actionMs = await page.evaluate(() => performance.now());
    await delay(tailMs);
    const sample = await page.evaluate(() => window.pavilionProfile.end());
    const row = run.stages[name] = {
      ms: round(sample.ms), actionUntilReadyMs: round(actionMs - sample.start),
      raf: summarize(sample.raf), eyes: summarize(sample.eyes), sky: summarize(sample.sky), body: summarize(sample.body),
      longFrames: sample.longFrames, assets: sample.assets,
      audio: { ...sample.audio, peakDbfs: sample.audio.peak ? round(20 * Math.log10(sample.audio.peak)) : null },
    };
    if (name === "cold.enableSound") {
      row.clickMs = sample.clickMs == null ? null : round(sample.clickMs);
      row.contextMs = sample.contextMs == null ? null : round(sample.contextMs);
      row.firstSignalMs = sample.firstSignalMs == null ? null : round(sample.firstSignalMs);
      console.log(device, name, "ms click/context/first signal", row.clickMs, row.contextMs, row.firstSignalMs,
        "raf max", row.raf.max, "frames >50ms", row.raf.over50);
      assert.ok(Number.isFinite(row.clickMs) && Number.isFinite(row.contextMs) && row.raf.frames >= 2,
        device + ": missing sound startup measurements");
    }
    console.log(device, name, "ms", row.ms, "raf p50/p95", row.raf.p50, row.raf.p95,
      "eye/body/sky paints", row.eyes.frames, row.body.frames, row.sky.frames, "peak", row.audio.peak.toFixed(5));
    checkCanvases(await page.evaluate(() => window.pavilionProfile.state()), name);
  }

  async function memory(stage) {
    await cdp.send("HeapProfiler.collectGarbage");
    const { JSHeapUsedSize, Nodes, JSEventListeners } = await page.metrics();
    const state = await page.evaluate(() => window.pavilionProfile.state());
    run.memory[stage] = { heapMiB: round(JSHeapUsedSize / 1048576), nodes: Nodes, listeners: JSEventListeners, workers: page.workers().length, ...state };
    checkCanvases(state, stage);
  }

  const tap = async selector => {
    await page.waitForSelector(selector, { visible: true });
    if (mobile) await page.tap(selector);
    else await page.click(selector);
  };
  const pressText = async (scope, part) => {
    const handle = await page.waitForFunction((s, p) => [...document.querySelectorAll(s + " button")]
      .find(b => b.getClientRects().length && !b.disabled && b.textContent.includes(p)), {}, scope, part);
    try {
      if (mobile) await handle.asElement().tap();
      else await handle.asElement().click();
    } finally { await handle.dispose(); }
  };
  const screen = phase => page.waitForSelector('[data-pavilion][data-screen="' + phase + '"]');
  const suggestion = "[data-ask] [data-suggestion]";
  async function firstQuestion() {
    const choices = await page.$$eval(suggestion, items => items.map(el => el.innerText.trim()));
    assert.equal(choices.length, 3, "Each cat should offer three questions before petting");
    assert.ok(choices.every(Boolean), "Missing suggested question");
    return choices[0];
  }
  async function checkQuestion(question) {
    const title = await page.$eval('[data-screen="ritual"] h1', el => el.textContent.trim());
    assert.equal(title, question, "The first tap must take this question straight to the table");
  }
  const idle = () => Promise.resolve();
  async function navigate(load) {
    await page.goto(base.href, { waitUntil: "load", timeout: 25_000 });
    await page.waitForFunction(() => Boolean(document.querySelector("[data-wall]")?.style.width));
    await page.evaluate(() => document.fonts.ready);
    await measure(load + ".gate", idle, 630);
    run.loads[load] = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const resources = performance.getEntriesByType("resource");
      return {
        ttfbMs: nav.responseStart, domMs: nav.domContentLoadedEventEnd, loadMs: nav.loadEventEnd,
        fcpMs: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null,
        resourceCount: resources.length,
        resourcesWithZeroTransfer: resources.filter(r => r.transferSize === 0 && r.decodedBodySize > 0).length,
        resourceTransferBytes: resources.reduce((n, r) => n + r.transferSize, 0),
      };
    });
    console.log(device, load, run.loads[load]);
  }

  // Observe the three physical coins independently of screen capture. A video
  // with repeated frames is not evidence of a corresponding game-loop stall.
  async function physicalJourney(kind) {
    const coins = kind === "coins", host = coins ? "玄机" : "上上";
    await delay(760);
    if (mobile) {
      await pressText("[data-seat]", host);
      await tap('[data-seat="' + (coins ? 1 : 0) + '"] [data-meet]');
    } else {
      await tap('[data-wall] button[aria-label^="' + host + '"]');
    }
    await page.waitForSelector(suggestion, { visible: true });
    await delay(720);
    const question = await firstQuestion();
    const table = coins ? '[aria-label="玄机的六爻"]' : '[aria-label="上上的签筒"]';
    await measure(kind + ".table", async () => {
      await tap(suggestion);
      await page.waitForSelector(table + '[data-phase=ready]');
    }, 690);
    await checkQuestion(question);
    if (coins) {
      for (let n = 1; n <= 6; n++) {
        await measure(kind + ".cast" + n, async () => {
          await tap(table + '[data-phase="ready"] [aria-label="向上滑动掷铜钱"]');
          await page.waitForFunction(k => document.querySelectorAll("[data-filled=true]").length === k, {}, n);
        }, 85);
      }
    } else {
      await measure(kind + ".shake", async () => {
        await pressText(table, "摇一签");
        await page.waitForSelector(table + '[data-phase=pick]');
      }, 200);
    }
    await measure(kind + ".reveal", async () => {
      if (!coins) await pressText(table, "拾起竹签");
      await screen("answer");
      await page.waitForSelector("[data-answer] canvas");
    }, 1050);
    await tap("[data-return]");
    await screen("hall");
  }

  async function journey(prefix, sound) {
    const reduced = prefix === "reentry";
    await measure(prefix + ".enter", async () => {
      await tap('[aria-label="推门进入上玄月"]');
      await screen("hall");
    }, reduced ? 220 : 1290);
    await memory(prefix + ".hall");
    if (sound) {
      await measure(prefix + ".enableSound", async () => {
        await tap('button[aria-label="开启音效"]');
        await page.waitForSelector('button[aria-label="关闭音效"][aria-pressed=true]');
      }, 650);
    }
    await measure(prefix + ".choose", async () => {
      if (mobile) {
        await pressText("[data-seat]", "月见");
        await tap('[data-seat="2"] [data-meet]');
      } else await tap('[data-wall] button[aria-label="月见 · 塔罗"]');
      await page.waitForSelector(suggestion, { visible: true });
    }, reduced ? 175 : 710);
    const question = await firstQuestion();
    await measure(prefix + ".deal", async () => {
      await tap(suggestion);
      await page.waitForSelector('[aria-label="月见的塔罗牌桌"][data-phase="fan"]');
    }, 180);
    await checkQuestion(question);
    await measure(prefix + ".pick", async () => {
      await tap('[data-phase="fan"] [data-hot="true"]');
      await page.waitForSelector('[data-phase="picked"]');
    }, reduced ? 140 : 475);
    await measure(prefix + ".flip", async () => {
      await tap('[data-phase="picked"] [data-focused="true"]');
      await screen("answer");
      await page.waitForSelector("[data-answer] canvas");
    }, reduced ? 240 : 1620);
    await memory(prefix + ".answer");
    await measure(prefix + ".answerIdle", idle, 510);
    await tap('[data-return]');
    await screen("hall");
    if (sound) {
      await physicalJourney("coins");
      await physicalJourney("lot");
      await tap('button[aria-label="关闭音效"]');
      await page.waitForSelector('button[aria-label="开启音效"]');
    }
    await delay(240);
    await memory(prefix + ".returned");
    await tap("button[aria-label='签匣']");
    await page.waitForSelector("dialog[open] [data-visit]");
    await delay(reduced ? 80 : 300);
    await measure(prefix + ".modalIdle", idle, 510);
    await tap('dialog[open] button[aria-label="关闭"]');
    await page.waitForSelector("dialog[open]", { hidden: true });
    await tap('[data-pavilion][data-screen="hall"] > header > button');
    await screen("gate");
    await memory(prefix + ".exit");
  }

  try {
    await navigate("cold");
    await memory("cold.before");
    await journey("cold", true);
    // Reuse the document to check that canvases and sound do not accumulate.
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await delay(300);
    await measure("reduced.gateIdle", idle, 690);
    await journey("reentry", false);
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
    await navigate("warm");
    await memory("warm.before");
    await journey("warm", false);

    const rows = Object.entries(run.stages);
    const on = rows.filter(([s]) => /^cold\.(enableSound|choose|deal|pick|flip|answerIdle)$/.test(s) || /^(coins|lot)\./.test(s));
    const off = rows.filter(([s]) => !on.some(([k]) => k === s));
    const peak = group => Math.max(...group.map(([, value]) => value.audio.peak));
    const events = group => group.reduce((sum, [, value]) => sum + value.audio.playingEvents, 0);
    run.audio = {
      enabledPeak: peak(on), disabledPeak: peak(off),
      enabledMediaEvents: events(on), disabledMediaEvents: events(off),
      enabledSignalDetected: peak(on) > .0001, disabledActivityDetected: peak(off) > .0001 || events(off) > 0,
    };
    const stopped = s => !run.stages[s].eyes.frames && !run.stages[s].sky.frames && !run.stages[s].body.frames;
    assert.ok(run.stages["cold.choose"].body.frames > 0, device + ": portrait did not render");
    run.idle = {
      coveredHallStopped: ["cold", "warm", "reentry"].every(k => stopped(k + ".modalIdle")),
      reducedGateStopped: stopped("reduced.gateIdle"),
      reducedBodyStopped: run.stages["reentry.choose"].body.frames === 0,
      noWorkersAfterClose: Object.values(run.memory).every(s => s.workers === 0),
      noBodyBehindAnswer: ["cold", "warm", "reentry"].every(k => !run.stages[k + ".answerIdle"].body.frames),
      reducedAnswerStopped: stopped("reentry.answerIdle"),
      noEyePaintBehindAnswer: ["cold", "warm", "reentry"].every(k => !run.stages[k + ".answerIdle"].eyes.frames),
      noCanvasAfterReducedReturn: run.memory["reentry.returned"].canvases.length === 0,
      noWebGL: Object.values(run.memory).every(s => !s.webglRequests),
    };
    console.log(device, "audio", run.audio, "idle", run.idle, "memory", JSON.stringify(run.memory));
    assert.ok(Object.values(run.idle).every(Boolean), device + ": unexpected canvas or paint in a paused state");
  } finally {
    await context.close();
  }
}

// Chrome's output is muted at the browser level. Never touch system audio settings.
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--mute-audio"] });
try {
  report.browser = await browser.version();
  await profile(browser, false);
  await profile(browser, true);
  assert.deepEqual(report.errors, []);
} catch (error) {
  report.errors.push(error.message);
  throw error;
} finally {
  await browser.close();
  report.finished = new Date().toISOString();
  const file = resolve(artifacts, "pavilion-profile.json");
  writeFileSync(file, JSON.stringify(report, null, 2));
  console.log("Saved", file);
}
