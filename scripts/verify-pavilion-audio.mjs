/**
 * BASE_URL=http://localhost:3000 node scripts/verify-pavilion-audio.mjs
 * Isolated desktop Chrome, no credentials, no remote services. Audio is measured
 * before the browser mute, never through a microphone or a system volume change.
 */
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import puppeteer from "puppeteer-core";

const base = new URL(process.env.BASE_URL ?? "http://localhost:3000");
assert.ok(["http:", "https:"].includes(base.protocol) && ["127.0.0.1", "[::1]", "localhost"].includes(base.hostname) &&
  !base.username && !base.password, "Use a loopback BASE_URL without credentials");
const chrome = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const music = "/audio/pavilion/moonlit.mp3";
const cats = { "上上 · 摇签": "lot", "玄机 · 六爻": "coins", "月见 · 塔罗": "tarot" };
const errors = [];
const downloads = new Set();

// Pass each channel through a unity-gain analyser. The application's own
// AudioContext remains separate from the test-only HTMLAudio monitor, so
// a loud music track can never hide a missing coin, or vice versa.
function installMeters() {
  const nodes = new Map(), media = new Map(), starts = [], failures = [];
  const volumes = [], effectsAt = [];
  const connect = AudioNode.prototype.connect, disconnect = AudioNode.prototype.disconnect;
  const play = HTMLMediaElement.prototype.play;
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function(...args) {
    effectsAt.push(performance.now());
    return start.apply(this, args);
  };
  const windowData = new Float32Array(2048);
  let monitor;
  let peaks = {};
  function meter(ctx, channel) {
    const analyser = ctx.createAnalyser();
    analyser.fftSize = windowData.length;
    connect.call(analyser, ctx.destination);
    nodes.set(analyser, channel);
    return analyser;
  }
  const effects = new WeakMap();
  AudioNode.prototype.connect = function(target, ...ports) {
    if (target !== this.context.destination || this.context === monitor) return connect.call(this, target, ...ports);
    if (!effects.has(target)) effects.set(target, meter(this.context, "effects"));
    connect.call(this, effects.get(target), ...ports);
    return target;
  };
  AudioNode.prototype.disconnect = function(...args) {
    if (effects.has(args[0])) args[0] = effects.get(args[0]);
    return disconnect.apply(this, args);
  };
  HTMLMediaElement.prototype.play = function(...args) {
    const path = new URL(this.currentSrc || this.src, location.href).pathname;
    starts.push(path);
    if (!media.has(this)) {
      monitor ??= new AudioContext();
      connect.call(monitor.createMediaElementSource(this), meter(monitor, path));
      media.set(this, path);
      this.addEventListener("error", () => failures.push(path + " media error"));
      if (this.loop) this.addEventListener("volumechange", () => volumes.push([performance.now(), this.volume]));
    }
    if (monitor.state !== "running") void monitor.resume().catch(e => failures.push(e.message));
    return play.apply(this, args);
  };
  setInterval(() => {
    for (const [analyser, name] of nodes) {
      if (analyser.context.state === "closed") { nodes.delete(analyser); continue; }
      if (analyser.context.state !== "running") continue;
      analyser.getFloatTimeDomainData(windowData);
      let peak = peaks[name] ?? 0;
      for (const n of windowData) peak = Math.max(peak, Math.abs(n));
      peaks[name] = peak;
    }
  }, 16);
  window.pavilionAudio = {
    reset() { peaks = {}; volumes.length = effectsAt.length = 0; },
    state() {
      return {
        hidden: document.hidden, starts, failures, peaks, volumes, effectsAt,
        tracks: Array.from(media, ([el, src]) => ({
          src, time: el.currentTime, loop: el.loop, paused: el.paused, volume: el.volume, muted: el.muted,
        })),
      };
    },
  };
}

const browser = await puppeteer.launch({ headless: true, executablePath: chrome, args: ["--mute-audio"] });
try {
  const context = await browser.createBrowserContext();
  const other = await context.newPage(); // Remains about:blank for the real visibilitychange test.
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  await page.setViewport({ width: 1440, height: 900 });
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    const url = new URL(request.url());
    if (["data:", "blob:", "about:"].includes(url.protocol)) return request.continue();
    if (url.origin !== base.origin || /^\/api(?:\/|$)/i.test(decodeURIComponent(url.pathname))) {
      errors.push("Blocked request: " + url.origin + url.pathname);
      return request.abort();
    }
    if (request.resourceType() === "media" || url.pathname.startsWith("/audio/")) downloads.add(url.pathname);
    return request.continue();
  });
  page.on("response", response => {
    const { pathname } = new URL(response.url());
    if (response.headers()["content-type"]?.startsWith("audio/")) downloads.add(pathname);
    if (pathname.startsWith("/audio/") && response.status() >= 400) errors.push(pathname + " " + response.status());
  });
  await page.evaluateOnNewDocument(installMeters);
  const state = () => page.evaluate(() => window.pavilionAudio.state());
  const reset = () => page.evaluate(() => window.pavilionAudio.reset());
  const tap = async selector => {
    await page.waitForSelector(selector, { visible: true });
    await page.click(selector);
  };
  const button = label => 'button[aria-label="' + label + '"]';
  const screen = phase => page.waitForSelector('[data-pavilion][data-screen="' + phase + '"]');
  const toggle = async (what, on) => {
    await tap(button((on ? "开启" : "关闭") + what));
    await page.waitForSelector(button((on ? "关闭" : "开启") + what) + '[aria-pressed="' + on + '"]');
  };
  const hear = async channel => {
    try {
      await page.waitForFunction(name => {
        const { peaks, tracks } = window.pavilionAudio.state();
        return peaks[name] > 0.0001 && (name === "effects" || tracks.some(t =>
          t.src === name && t.time > 0.025 && !t.paused && t.volume > 0 && !t.muted));
      }, { polling: 20, timeout: 5000 }, channel);
    } catch (cause) {
      throw new Error("Missing signal on " + channel + " " + JSON.stringify(await state()), { cause });
    }
    console.log("OK", channel, "peak", (await state()).peaks[channel].toFixed(5));
  };
  const quietWindow = async (allowMusic = false) => {
    await delay(120); // allow the compressor and analyser windows to drain
    await reset();
    await delay(350);
    const { peaks, tracks, failures } = await state();
    assert.deepEqual(failures, []);
    for (const [name, peak] of Object.entries(peaks)) {
      if (allowMusic && name === music) continue;
      assert.ok(peak < 0.0001, "Unexpected sound: " + name + " " + peak);
    }
    for (const t of tracks) if (!allowMusic || t.src !== music) assert.ok(t.paused, t.src + " still running");
    if (allowMusic) await hear(music);
  };
  const choose = async label => {
    await screen("hall");
    await reset();
    await tap("[data-wall] " + button(label));
    await screen("ask");
  };
  const back = async () => {
    await page.keyboard.press("Escape");
    await screen("hall");
    await delay(740);
  };
  const meow = async label => {
    await choose(label);
    const file = "/audio/pavilion/" + cats[label] + ".wav";
    await hear(file);
    assert.ok(downloads.has(file), "No cat clip request for " + label);
    assert.equal((await state()).starts.at(-1), file);
  };
  const stroke = async response => {
    await delay(1090);
    await reset();
    await tap("[data-pet]");
    await hear("/audio/pavilion/" + response + ".wav");
  };
  const background = async () => {
    const before = (await state()).tracks.find(t => t.src === music);
    assert.ok(before && !before.paused);
    await other.bringToFront();
    await page.waitForFunction(() => document.hidden && window.pavilionAudio.state().tracks.every(t => t.paused),
      { polling: 50, timeout: 5000 });
    const parked = (await state()).tracks.find(t => t.src === music).time;
    await delay(320);
    assert.equal((await state()).tracks.find(t => t.src === music).time, parked);
    await reset();
    await page.bringToFront();
    await page.waitForFunction(() => !document.hidden);
    await hear(music);
    const after = await state();
    const song = after.tracks.filter(t => t.src === music);
    assert.equal(song.length, 1, "resuming must not stack music players");
    assert.ok(song[0].time >= parked, "music restarted from the beginning");
    assert.ok(after.tracks.every(t => t.src === music || t.paused), "old meow resumed");
    console.log("OK hidden pauses all players and foreground resumes music only");
  };
  const table = '[aria-label="玄机的六爻"]';
  const toss = button("向上滑动掷铜钱");
  const musicAt = level => page.waitForFunction((path, target) => window.pavilionAudio.state().tracks.some(t =>
    t.src === path && !t.paused && Math.abs(t.volume - target) < 0.00001), { timeout: 1800 }, music, level);
  const castWithMusic = async (round, effects) => {
    await page.waitForSelector(table + '[data-phase="ready"]');
    await musicAt(0.27);
    await reset();
    // The coin centres move between releases. Use the stationary shortcut
    // for repeated sound measurements, and the coins for the first throw.
    await tap(round === 1 ? toss : table + " [role=status] + button");
    await page.waitForSelector(table + '[data-phase="toss"]');
    await page.waitForFunction((scope, n) =>
      document.querySelectorAll(scope + " [data-filled=true]").length === n, {}, table, round);
    await musicAt(0.27);
    const { volumes, effectsAt, peaks } = await state();
    const dips = volumes.filter(([, value]) => value < 0.269);
    if (!effects) {
      assert.equal(dips.length, 0, "A silent throw changed the music");
      assert.equal(effectsAt.length, 0, "A muted throw started a sound");
      return;
    }
    // The first source is the launch. A faint graze may precede the audible
    // contact that moves the score, so compare against all contact times.
    assert.ok(effectsAt.length >= 2 && peaks.effects > 0.0001, "Missing coin contacts");
    assert.ok(dips.length > 2, "Missing or abrupt dip");
    const [when] = dips[0];
    assert.ok(effectsAt.slice(1).some(time => when >= time && when - time < 100), "Dip must start on impact, not launch");
    const low = Math.min(...dips.map(([, value]) => value));
    assert.ok(low >= 0.15 && low < 0.195, "Unexpected music level during contact: " + low);
    const last = volumes.at(-1);
    assert.ok(last[0] - when >= 260 && Math.abs(last[1] - 0.27) < 0.0001, "Music failed to recover");
    console.log("OK cast", round, "music", low.toFixed(3), "recovered after", Math.round(last[0] - when), "ms");
  };

  await page.goto(base.href, { waitUntil: "load" });
  await page.waitForFunction(() => Boolean(document.querySelector("[data-wall]")?.style.width));
  await page.waitForSelector(button("开启背景音乐") + '[aria-pressed=false]');
  await page.waitForSelector(button("开启音效") + '[aria-pressed=false]');
  await quietWindow();
  assert.deepEqual([...downloads], [], "audio was fetched before opt-in");
  assert.deepEqual((await state()).starts, [], "media tried to autoplay");
  console.log("OK default silent, no audio downloads");

  await toggle("背景音乐", true);
  await hear(music);
  const gate = (await state()).tracks[0];
  assert.ok(gate.loop, "music must loop");
  await musicAt(0.52);
  await tap(button("上玄月 · 入阁指南"));
  await musicAt(0.18);
  await page.keyboard.press("Escape");
  await musicAt(0.52);
  console.log("OK panel lowers and restores the gate music");
  await reset();
  await tap(button("推门进入上玄月"));
  await screen("hall");
  await delay(1350);
  await hear(music);
  assert.equal((await state()).starts.length, 1);
  assert.ok((await state()).tracks[0].time > gate.time);
  assert.deepEqual([...downloads], [music], "music toggle also downloaded effects");
  await quietWindow(true);

  await reset();
  await toggle("音效", true);
  await hear("effects");
  assert.ok(downloads.has("/audio/pavilion/foley.wav"));
  await meow("上上 · 摇签");
  await stroke("purr");
  await stroke("chirp");
  await toggle("音效", false);
  await quietWindow(true);
  await back();
  const count = (await state()).starts.length;
  await choose("玄机 · 六爻");
  await tap("[data-pet]");
  await quietWindow(true);
  assert.equal((await state()).starts.length, count, "muted cat still tried to play");
  assert.ok(!downloads.has("/audio/pavilion/coins.wav"));
  const suggestion = "[data-ask] [data-suggestion]";
  await tap(suggestion);
  await castWithMusic(1, false);
  await tap("[data-cancel]");
  await screen("ask");
  await back();

  await toggle("背景音乐", false);
  await quietWindow();
  await toggle("音效", true);
  await meow("玄机 · 六爻");
  await stroke("coins-purr");
  const questions = await page.$$eval(suggestion, options => options.map(el => el.innerText.trim()));
  assert.equal(questions.length, 2, "After petting, Xuanji should offer two new questions");
  assert.ok(questions.every(Boolean));
  await tap(suggestion);
  await page.waitForSelector(table + '[data-phase="ready"]');
  assert.equal(await page.$eval('[data-screen="ritual"] h1', el => el.textContent.trim()), questions[0]);
  await delay(650);
  await reset();
  await tap(toss);
  await page.waitForSelector(table + ' [data-filled=true]');
  await hear("effects");
  assert.equal((await state()).peaks[music] ?? 0, 0, "music played with effects alone");
  await tap("[data-cancel]");
  await screen("ask");
  await toggle("背景音乐", true);
  await hear(music);
  await tap(suggestion);
  for (let round = 1; round <= 6; round++) await castWithMusic(round, true);
  await screen("answer");
  await back();
  await meow("月见 · 塔罗");
  await stroke("chirp");
  await stroke("tarot-purr");
  await background();
  await toggle("背景音乐", false);
  await toggle("音效", false);
  await back();
  await reset();
  await choose("上上 · 摇签");
  await delay(500);
  const end = await state();
  assert.ok(Object.values(end.peaks).every(peak => peak < 0.0001), "media active after both toggles off");
  await quietWindow();
  assert.deepEqual(errors, []);
  console.log("OK independent switches, three distinct meows, procedural effects, no output when off");
} finally {
  await browser.close();
}
