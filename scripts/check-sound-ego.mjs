// ego-browser nodejs < scripts/check-sound-ego.mjs
// Use only the agent's own tab. Meters precede a zero-gain output,
// so the test never touches a microphone, system volume, or saved game.
const assert = (await import("node:assert/strict")).default;
const name = "上玄月九项复评";
const entry = (await listTaskSpaces()).find(space => space.name === name);
const task = entry ? await useTaskSpace(name) : await createTaskSpace(name);
const page = task.page("p1");
assert.equal((await task.tabs()).find(t => t.label === "p1")?.openedBy, "agent");
const origin = "http://127.0.0.1:3198";

function probe(origin) {
  if (location.origin !== origin || window.soundTest) return;
  for (const key of ["localStorage", "sessionStorage"]) {
    const entries = new Map();
    Object.defineProperty(window, key, { configurable: true, value: {
      getItem: k => entries.get(k) ?? null,
      setItem: (k, v) => entries.set(k, String(v)),
      removeItem: k => entries.delete(k),
    } });
  }
  const qa = window.soundTest = {
    peaks: {}, first: {}, totals: {}, volumes: [], effects: 0, starts: [], failures: [], voices: 0,
  };
  qa.reset = () => { qa.peaks = {}; qa.first = {}; qa.volumes.length = qa.effects = 0; };
  const meters = new Map(), media = new Set(), buses = new WeakMap();
  const connect = AudioNode.prototype.connect;
  const start = AudioBufferSourceNode.prototype.start;
  const play = HTMLMediaElement.prototype.play;
  let monitor;
  function meter(ctx, name) {
    const analyser = ctx.createAnalyser(), mute = ctx.createGain();
    mute.gain.value = 0;
    connect.call(analyser, mute);
    connect.call(mute, ctx.destination);
    meters.set(analyser, name);
    return analyser;
  }
  AudioNode.prototype.connect = function(target, ...args) {
    if (target !== this.context.destination) return connect.call(this, target, ...args);
    if (!buses.has(target)) buses.set(target, meter(this.context, "effects"));
    connect.call(this, buses.get(target), ...args);
    return target;
  };
  AudioBufferSourceNode.prototype.start = function(...args) {
    qa.effects++;
    return start.apply(this, args);
  };
  HTMLMediaElement.prototype.play = function(...args) {
    const file = this.src.split("/").at(-1);
    qa.starts.push(file);
    if (!media.has(this)) {
      monitor ??= new AudioContext();
      connect.call(monitor.createMediaElementSource(this), meter(monitor, file));
      media.add(this);
      this.addEventListener("error", () => qa.failures.push(file));
      this.addEventListener("playing", () => {
        const active = [...media].filter(el => !el.loop && !el.paused && !el.ended);
        qa.voices = Math.max(qa.voices, active.length);
      });
      if (this.loop) {
        qa.music = this;
        this.addEventListener("volumechange", () => qa.volumes.push(this.volume));
      }
    }
    if (monitor.state !== "running") void monitor.resume().catch(e => qa.failures.push(e.message));
    return play.apply(this, args);
  };
  const samples = new Float32Array(2048);
  const timer = setInterval(() => {
    for (const [analyser, name] of meters) {
      if (analyser.context.state !== "running") continue;
      analyser.getFloatTimeDomainData(samples);
      let max = 0;
      for (const n of samples) max = Math.max(max, Math.abs(n));
      if (max > .0001) qa.first[name] ??= max;
      qa.peaks[name] = Math.max(max, qa.peaks[name] ?? 0);
      qa.totals[name] = Math.max(max, qa.totals[name] ?? 0);
    }
  }, 16);
  qa.stop = () => {
    clearInterval(timer);
    for (const el of media) el.pause();
    void monitor?.close();
  };
}

const init = await page.cdp("Page.addScriptToEvaluateOnNewDocument", {
  source: "(" + probe.toString() + ")(" + JSON.stringify(origin) + ")",
});
const button = name => 'button[aria-label="' + name + '"]';
const screen = phase => page.waitForSelector('[data-screen="' + phase + '"]');
const reset = () => page.evaluate(() => soundTest.reset());
const state = () => page.evaluate(() => {
  const { peaks, first, totals, volumes, effects, starts, failures, voices, music } = soundTest;
  return { peaks, first, totals, volumes, effects, starts, failures, voices, muted: music?.paused };
});
const tap = async (selector, label) => {
  await page.waitForSelector(selector);
  await page.snapshot();
  await page.click(selector, { label });
};
const toggle = async (name, on) => {
  await tap(button((on ? "开启" : "关闭") + name), (on ? "开启" : "关闭") + " 游戏 " + name);
  await page.waitForSelector(button((on ? "关闭" : "开启") + name) + '[aria-pressed="' + on + '"]');
};
const musicAt = level => page.waitForFunction(v =>
  !soundTest.music.paused && Math.abs(soundTest.music.volume - v) < .0001, level, { timeout: 4000 });
const hear = async name => {
  // Wait for the main syllable before another stroke can interrupt it.
  await page.waitForFunction(k => soundTest.peaks[k] > (k.endsWith(".wav") ? .04 : .001), name, { timeout: 5000 });
  console.log(name, "首个有效采样窗口", (await state()).first[name].toFixed(5));
};
const meet = async label => {
  await screen("hall");
  await reset();
  await tap("[data-wall] " + button(label), "选择 猫仙 提问");
  await screen("ask");
};
const leave = async () => {
  await tap("[data-cancel]", "收起 桌上 器物");
  await screen("ask");
  await tap("header > button", "返回 三猫 大厅");
  await screen("hall");
};

try {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
  await page.cdp("Emulation.setTouchEmulationEnabled", { enabled: false });
  await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
  await page.goto(origin);
  await page.waitForFunction(() => !!document.querySelector("[data-wall]")?.style.width && !!window.soundTest);
  assert.deepEqual((await state()).starts, []);
  assert.equal(await page.evaluate(() => performance.getEntriesByType("resource").some(r => r.name.includes("/audio/"))), false);
  await toggle("背景音乐", true);
  await hear("moonlit.mp3");
  await musicAt(.52);
  await tap(button("推门进入上玄月"), "推门 进入 上玄月");
  await screen("hall");
  await musicAt(.39);
  assert.equal((await state()).effects, 0);
  assert.deepEqual((await state()).starts, ["moonlit.mp3"]);
  await toggle("音效", true);
  await hear("effects");
  await meet("上上 · 摇签");
  await hear("lot.wav");
  await musicAt(.22);
  await tap("[data-pet]", "摸头 听 呼噜");
  await hear("purr.wav");
  await musicAt(.39);
  console.log("上上问候和摸头后配乐恢复");
  await toggle("背景音乐", false);
  await tap("[data-silent]", "默念 开始 摇签");
  await screen("ritual");
  await page.waitForSelector('section[data-phase="ready"]');
  await reset();
  await tap(button("摇动签筒"), "摇签 听 竹签");
  await page.waitForSelector('section[data-phase="pick"]');
  await hear("effects");
  assert.ok((await state()).effects >= 2 && (await state()).muted);
  await leave();
  await meet("玄机 · 六爻");
  await hear("coins.wav");
  await toggle("背景音乐", true);
  await musicAt(.22);
  await tap("[data-silent]", "默念 开始 投掷");
  await screen("ritual");
  await musicAt(.27);
  await reset();
  await tap(button("向上滑动掷铜钱"), "掷钱 听 落点");
  await page.waitForSelector("[data-filled=true]");
  await hear("effects");
  await musicAt(.27);
  const cast = await state(), low = Math.min(...cast.volumes);
  assert.ok(cast.effects >= 2 && low >= .15 && low < .20);
  console.log("铜钱声源", cast.effects, "配乐最低音量", low.toFixed(3), "已恢复");
  await leave();
  await meet("月见 · 塔罗");
  await hear("tarot.wav");
  await musicAt(.22);
  await tap("[data-pet]", "摸头 听 短叫");
  await hear("chirp.wav");
  await tap("[data-silent]", "默念 开始 洗牌");
  await page.waitForSelector('section[data-phase="fan"]');
  await hear("effects");
  await reset();
  await tap('[data-tarot-slot="11"]', "抽出 塔罗 卡牌");
  await page.waitForSelector('section[data-phase="picked"]');
  await hear("effects");
  await toggle("音效", false);
  await leave();
  await meet("上上 · 摇签");
  await tap("[data-pet]", "检查 静音 摸头");
  await musicAt(.39);
  await hear("moonlit.mp3");
  const muted = await state();
  assert.ok(muted.starts.at(-1) === "chirp.wav" && muted.effects === 0);
  assert.equal(muted.voices, 1);
  assert.deepEqual(muted.failures, []);
  await toggle("背景音乐", false);
  assert.equal((await state()).muted, true);
  const { totals } = await state();
  for (const file of ["moonlit.mp3", "effects", "lot.wav", "purr.wav", "coins.wav", "tarot.wav", "chirp.wav"]) {
    assert.ok(totals[file] > .01 && totals[file] < 1, file + " peak " + totals[file]);
  }
  console.log("全程实测峰值（零增益输出前）", totals);
  console.log("双开关、三猫、三种游戏音效、配乐避让与恢复、单声源均通过");
} catch (error) {
  console.log(await state().catch(() => "音频探针未初始化"));
  throw error;
} finally {
  await page.evaluate(() => window.soundTest?.stop());
  await page.cdp("Page.removeScriptToEvaluateOnNewDocument", init);
  await page.cdp("Emulation.clearDeviceMetricsOverride");
  await page.cdp("Emulation.setEmulatedMedia", { features: [] });
}
