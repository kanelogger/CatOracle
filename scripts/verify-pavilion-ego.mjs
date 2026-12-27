// Run with ego-browser nodejs < scripts/verify-pavilion-ego.mjs.
// Only use an agent-owned page. Model settings and history stay in a fake
// store owned by this document, isolated from the normal profile.
const assert = (await import("node:assert/strict")).default;
const name = "上玄月九项复评";
const origin = "http://127.0.0.1:3198";
const entry = (await listTaskSpaces()).find(s => s.name === name);
const task = entry ? await useTaskSpace(name) : await createTaskSpace(name);
const page = task.page("p1");
assert.equal((await task.tabs()).find(t => t.label === "p1")?.openedBy, "agent");

function testPage(origin) {
  if (location.origin !== origin) return;
  for (const key of ["localStorage", "sessionStorage"]) {
    const data = new Map();
    Object.defineProperty(window, key, { configurable: true, value: {
      getItem: k => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, String(v)),
      removeItem: k => data.delete(k),
    } });
  }
  const qa = window.pavilionTest = { first: [], errors: [], frames: [], arrivals: [] };
  window.addEventListener("error", e => qa.errors.push(e.message));
  new MutationObserver(() => {
    const root = document.querySelector("[data-pavilion]");
    if (!root || root.dataset.screen === qa.screen) return;
    qa.screen = root.dataset.screen;
    if (qa.screen === "ritual") qa.first.push({
      method: root.dataset.host,
      title: root.querySelector("main h1")?.textContent,
      instrument: root.querySelector("main section[data-phase]")?.ariaLabel,
    });
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-screen"] });
  let previous;
  function inspectCut(t) {
    const section = document.querySelector("main section[data-phase]");
    if (!section || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (section !== previous) {
      previous = section;
      qa.arrivals.push({ start: t, frames: 0, ghosts: 0, gaps: 0, overlaps: 0, crop: 0, visible: false });
    }
    const cut = qa.arrivals.at(-1);
    if (t - cut.start > 620) return;
    const stage = section.firstElementChild, instructions = section.lastElementChild;
    const table = document.querySelector("[data-play-surface]");
    // The painted card extends past its hit strip. Check the ink, including
    // its rotated corners. Only three cards are above the table at first.
    const objects = stage.querySelectorAll("[data-instrument], [data-tarot-slot] > span:first-child");
    if (!objects.length || !table) return;
    cut.frames++;
    if (Number(getComputedStyle(stage).opacity) < .03) {
      if (Number(getComputedStyle(table).opacity) > .97) cut.gaps++;
      return;
    }
    if (!cut.visible && section.dataset.gathering === "true") {
      cut.backs = Array.from(objects).filter(o => getComputedStyle(o).visibility !== "hidden").length;
    }
    cut.visible = true;
    const bottom = Math.max(...Array.from(objects, o => o.getBoundingClientRect().bottom));
    if (Number(getComputedStyle(table).opacity) < .98) cut.ghosts++;
    if (bottom > innerHeight + 1) cut.crop++;
    if (Number(getComputedStyle(instructions).opacity) > .03 &&
        bottom > instructions.getBoundingClientRect().top + 1) cut.overlaps++;
  }
  function tick(t) {
    if (qa.screen === "ritual") inspectCut(t);
    if (qa.last && !document.hidden) qa.frames.push([t, t - qa.last]);
    qa.last = t;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

const init = await page.cdp("Page.addScriptToEvaluateOnNewDocument", {
  source: "(" + testPage.toString() + ")(" + JSON.stringify(origin) + ")",
});
const wait = selector => page.waitForSelector(selector, { timeout: 10000 });
const screen = async phase => {
  await wait('[data-screen="' + phase + '"]');
  await page.snapshot();
};
const device = async mobile => {
  await page.cdp("Emulation.setDeviceMetricsOverride", {
    width: mobile ? 390 : 1440, height: mobile ? 844 : 900, mobile, deviceScaleFactor: 1,
  });
  await page.cdp("Emulation.setTouchEmulationEnabled", { enabled: mobile });
  await page.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: mobile ? "reduce" : "no-preference" }],
  });
};
async function tap(selector) {
  await wait(selector);
  await page.snapshot();
  await page.waitForFunction(s => {
    const el = document.querySelector(s);
    if (!el) return false;
    const box = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
  }, selector, { timeout: 5000 });
  const point = await page.evaluate(s => {
    const el = document.querySelector(s), box = el.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    if (!el.contains(document.elementFromPoint(x, y))) throw Error("Unreachable: " + s);
    return { x, y };
  }, selector);
  await page.cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await page.cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
async function checkModelSave() {
  const dialog = 'dialog[open][aria-label="请神"]';
  const field = dialog + ' input[name="name"]';
  const submit = dialog + ' button[type="submit"]';
  const toast = "[data-config-toast]";
  const modelName = "验收模型";
  await page.click('button[aria-label="请神"]', { label: "打开 模型 设置" });
  await wait(field);
  await page.snapshot();
  await page.fill(field, "");
  await page.click(submit, { label: "检查 无效 配置" });
  await page.waitForFunction(s => document.querySelector(s)?.getAttribute("aria-invalid") === "true", field);
  assert.ok(await page.evaluate(s => document.querySelector(s)?.textContent.includes("请检查标记的字段"), dialog));
  await page.snapshot();
  await page.fill(field, modelName);
  await page.evaluate(() => {
    const original = localStorage.setItem;
    localStorage.setItem = () => { throw new DOMException("Test quota failure", "QuotaExceededError"); };
    pavilionTest.restoreStorage = () => { localStorage.setItem = original; };
  });
  try {
    await page.click(submit, { label: "模拟 保存 失败" });
    await page.waitForFunction(s => document.querySelector(s)?.textContent.includes("配置保存未完成"), dialog);
    assert.equal(await page.evaluate(s => document.querySelector(s)?.value, field), modelName);
    assert.equal(await page.evaluate(s => document.querySelector(s)?.textContent.trim(), toast), "");
  } finally {
    await page.evaluate(() => pavilionTest.restoreStorage());
  }
  await page.snapshot();
  await page.click(submit, { label: "保存 并 使用 模型" });
  await page.waitForSelector(dialog, { state: "hidden" });
  await page.waitForFunction(({ selector, name }) => {
    const text = document.querySelector(selector)?.textContent ?? "";
    return text.includes("保存成功") && text.includes("当前使用「" + name + "」") && text.includes("本地解读");
  }, { selector: toast, name: modelName });
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("catoracle.models.v1"))[0].name), modelName);
  await screen("gate");
  console.log("模型设置校验错误、存储失败保留草稿、保存成功关闭弹窗并提示均通过");
}
async function checkBack(selector, label) {
  const control = await page.evaluate(s => {
    const button = document.querySelector(s);
    const box = button.getBoundingClientRect();
    return {
      label: button.ariaLabel, title: button.title, text: button.innerText.trim(),
      icon: !!button.querySelector('svg[aria-hidden="true"]'),
      touch: box.width >= 44 && box.height >= 44,
    };
  }, selector);
  assert.deepEqual(control, { label, title: label, text: "", icon: true, touch: true });
}
const introductions = [
  "我是上上。拿不定主意？摇一签，看看今天的风往哪儿吹。",
  "在下玄机。若想知道事情会怎样发展，就用这三枚铜钱起一卦。",
  "我叫月见。心里藏着谁？让塔罗牌听听你的故事。",
];
async function checkIntro(seat) {
  const selector = '[data-seat="' + seat + '"] [data-meet]';
  await wait(selector);
  assert.equal(await page.evaluate(s => document.querySelector(s).innerText.trim(), selector), introductions[seat]);
  assert.doesNotMatch(await page.evaluate(() => document.querySelector("[data-seat]").innerText), /问问/);
}
async function meet(index) {
  await screen("hall");
  await tap('[data-seat] button[aria-pressed]:nth-of-type(' + index + ')');
  await checkIntro(index - 1);
  await tap('[data-seat="' + (index - 1) + '"] [data-meet]');
  await screen("ask");
}
const questions = () => page.evaluate(() => [...document.querySelectorAll("[data-suggestion]")].map(b => b.innerText.trim()));
const visits = () => page.evaluate(() => JSON.parse(localStorage.getItem("catoracle.visits.v1") ?? "[]"));

async function checkRepeatedEnter(selector) {
  await page.snapshot();
  await page.focus(selector);
  await page.evaluate(() => {
    pavilionTest.repeatBlocked = false;
    document.addEventListener("keydown", e => {
      pavilionTest.repeatBlocked = e.repeat && e.key === "Enter" && e.defaultPrevented;
    }, { once: true });
  });
  const enter = { code: "Enter", key: "Enter", windowsVirtualKeyCode: 13 };
  try {
    await page.cdp("Input.dispatchKeyEvent", { ...enter, type: "keyDown", text: "\r", autoRepeat: true });
  } finally {
    await page.cdp("Input.dispatchKeyEvent", { ...enter, type: "keyUp" });
  }
  assert.ok(await page.evaluate(() => pavilionTest.repeatBlocked), "A held Enter must not take another turn");
}

async function checkSweepThenEnter() {
  await page.snapshot();
  await page.focus('[data-tarot-slot="21"]');
  const [from, to] = await page.evaluate(() => [21, 16].map(slot => {
    const box = document.querySelector('[data-tarot-slot="' + slot + '"]').getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }));
  const sweep = async () => {
    await page.cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    await page.cdp("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [to] });
    await wait('[data-phase="fan"] [data-tarot-slot="16"][data-hot=true]');
  };
  await sweep();
  await page.cdp("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await wait('[data-phase="fan"] [data-tarot-slot="21"][data-hot=true]:focus');
  await sweep();
  await page.cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait('[data-phase="fan"] [data-tarot-slot="16"][data-hot=true]:focus');
  await page.snapshot();
  await page.keyboard.press("Enter");
  await wait('[data-phase="picked"] [data-tarot-slot="16"][data-focused=true]');
  await page.snapshot();
  await page.keyboard.press("Escape");
  await wait('[data-phase="fan"] [data-tarot-slot="16"][data-hot=true]:focus');
}

async function checkFan() {
  await wait('section[data-phase="fan"]');
  assert.equal(await page.evaluate(() => document.querySelector('[data-phase="fan"]').lastElementChild.innerText.trim()), "重新洗牌");
  const slots = await page.evaluate(() => Array.from(document.querySelectorAll("[data-tarot-slot]"), el => {
    const hit = el.getBoundingClientRect();
    const painted = el.firstElementChild.getBoundingClientRect();
    const target = document.elementFromPoint(hit.left + hit.width / 2, hit.top + hit.height / 2);
    return {
      visible: painted.left >= -1 && painted.right <= innerWidth + 1 && painted.bottom <= innerHeight + 1,
      hit: target?.closest("[data-tarot-slot]")?.dataset.tarotSlot,
      active: el.dataset.hot === "true",
    };
  }));
  assert.deepEqual(slots.map(s => s.hit), Array.from({ length: 22 }, (_, i) => String(i)));
  assert.ok(slots.every(s => s.visible));
  assert.equal(slots.filter(s => s.active).length, 1);
}

async function checkAtlas() {
  const dialog = 'dialog[open][aria-label="图鉴"]';
  const search = dialog + ' input[aria-label="搜索塔罗牌"]';
  const count = () => page.evaluate(() => document.querySelectorAll("dialog[open] [data-thumb]").length);
  async function checkSides(painting) {
    const read = () => page.evaluate(s => {
      const modal = document.querySelector(s);
      const card = modal.querySelector("[data-tarot-index]");
      return {
        painting: card ? [Number(card.dataset.tarotIndex), card.dataset.reversed] : null,
        buttons: [...modal.querySelectorAll("article button")].map(b => b.innerText),
        back: modal.querySelector("nav button")?.ariaLabel,
        extras: !!modal.querySelector("details, dialog, figcaption, h4"),
        keywords: modal.querySelector("article p").textContent.replace(/^(正位|逆位)\s*/, ""),
        sides: [...modal.querySelectorAll("[data-card-meaning]")].map(el => el.dataset.cardMeaning),
        text: modal.querySelector("[data-card-meaning]").innerText,
      };
    }, dialog);
    const before = await read();
    assert.deepEqual(before.sides, ["upright"]);
    assert.deepEqual(before.painting, painting);
    assert.deepEqual(before.buttons, ["正位", "逆位"]);
    assert.equal(before.back, painting ? "返回搜索结果" : "返回全部牌面");
    await checkBack(dialog + " nav button", before.back);
    assert.equal(before.extras, false);
    await page.snapshot({ scope: "full_page" });
    await page.click('loc=role:button[name="逆位"]', { label: "查看 图鉴 逆位" });
    await wait(dialog + ' [data-card-meaning="reversed"]');
    const after = await read();
    assert.notEqual(after.keywords, before.keywords);
    assert.notEqual(after.text, before.text);
    assert.deepEqual(after, { ...before, sides: ["reversed"], keywords: after.keywords, text: after.text });
  }
  await page.click('button[aria-label="图鉴"]', { label: "打开 月见 图鉴" });
  await wait(search);
  await page.snapshot();
  assert.equal(await count(), 22);
  await page.click('loc=role:button[name="小牌 · 56"]', { label: "查看 四组 小牌" });
  await wait('[data-thumb="22"]');
  assert.equal(await count(), 56);
  await page.snapshot({ scope: "full_page" });
  await page.click('[data-thumb="22"]', { label: "阅读 权杖 首牌" });
  await wait('[data-card-meaning="upright"]');
  await page.snapshot();
  assert.equal(await page.evaluate(() => document.querySelector("dialog[open] [data-tarot-index]")), null);
  await page.click('button[aria-label="上一张"]', { label: "回绕 至 星币国王" });
  await page.waitForFunction(() => document.querySelector("dialog[open] h2")?.textContent.includes("星币国王"));
  await checkSides(null);
  await page.snapshot();
  await page.click('button[aria-label="下一张"]', { label: "翻回 权杖 首牌" });
  await page.waitForFunction(() => document.querySelector("dialog[open] h2")?.textContent.includes("权杖"));
  await page.snapshot();
  await page.click('loc=role:button[name="返回全部牌面"]', { label: "返回 小牌 列表" });
  await wait(search);
  await page.snapshot({ scope: "full_page" });
  await page.fill(search, "隐者");
  await wait('[data-thumb="9"]');
  await page.snapshot();
  await page.click('[data-thumb="9"]', { label: "用 别名 查隐士" });
  await wait(dialog + ' [data-card-meaning="upright"]');
  await checkSides([9, "false"]);
  await page.click('button[aria-label="返回搜索结果"]', { label: "返回 搜索 结果" });
  await wait(search);
  assert.equal(await page.evaluate(s => document.querySelector(s).value, search), "隐者");
  await page.keyboard.press("Escape");
  await page.waitForSelector(dialog, { state: "hidden" });
  await screen("gate");
  console.log("通过图鉴大小牌切换、跨组搜索、异名、固定牌面切换正逆位和翻页");
}

// Reopen one real lot of each grade in a fresh, document-only archive.
async function checkLotSeals() {
  await device(true);
  await page.goto(origin);
  await page.waitForFunction(() => !!document.querySelector("[data-wall]")?.style.width);
  const grades = ["上上", "上中", "中平", "下平", "下下"];
  await page.evaluate(() => {
    if (!window.pavilionTest || localStorage instanceof Storage) throw Error("Expected test storage");
    localStorage.setItem("catoracle.visits.v1", JSON.stringify([1, 2, 4, 26, 3].map(number => ({
      id: "lot-" + number, question: "心中默念", createdAt: new Date().toISOString(),
      edition: 2, modelName: "本地解签", isDemo: true, outcome: { method: "lot", number }, content: "验收签等",
    }))));
  });
  for (const [i, grade] of grades.entries()) {
    await tap('[aria-label="签匣"]');
    await tap('[data-visit]:nth-of-type(' + (i + 1) + ')');
    await screen("answer");
    await wait('[data-omen] [data-seal="zhuwen"]');
    const stamp = await page.evaluate(() => {
      const mark = document.querySelector('[data-omen] [data-seal="zhuwen"]');
      const url = mark.style.backgroundImage || mark.textContent;
      pavilionTest.prints ??= new Set();
      pavilionTest.prints.add(url);
      return { grade: mark.ariaLabel, count: pavilionTest.prints.size, drawn: url.includes("data:image/png") || !!mark.querySelector("text") };
    });
    assert.deepEqual(stamp, { grade: grade + "签", count: i + 1, drawn: true });
    await tap('[data-verse]');
    assert.equal(await page.evaluate(() => !!document.querySelector("dialog[open]")), false);
  }
  console.log("五种签等印面各异，触摸签诗不打开弹窗");
}

async function sixThrows() {
  await checkRepeatedEnter('[data-coin-grip="1"]');
  assert.equal(await page.evaluate(() => document.querySelectorAll("[data-filled=true]").length), 0);
  // Sample the last landing before reduced motion switches to the answer.
  await page.evaluate(() => {
    const tray = document.querySelector("[data-coin-row]").parentElement;
    pavilionTest.rows = [];
    const landings = new MutationObserver(() => {
      const coins = [...tray.querySelectorAll("[data-face]")];
      coins.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
      pavilionTest.rows.push(coins.map(coin => coin.dataset.face === "head" ? "字" : "背").join(""));
      if (pavilionTest.rows.length === 6) landings.disconnect();
    });
    landings.observe(tray, { subtree: true, attributeFilter: ["data-filled"] });
  });
  for (let i = 0; i < 6; i++) {
    await tap('section[data-phase="ready"] [data-coin-grip="' + (i % 3) + '"]');
    await page.waitForFunction(n => document.querySelectorAll("[data-filled=true]").length === n, i + 1);
  }
  await screen("answer");
  await wait('[data-answer] button[aria-label="查看六次投掷"]:focus');
  const [reading] = await visits();
  assert.equal(await page.evaluate(() => document.querySelector("[data-answer]").hasAttribute("data-landing")), false);
  assert.equal(reading.tosses.length, 6);
  assert.deepEqual(reading.tosses, await page.evaluate(() => pavilionTest.rows));
  return reading;
}

// Inject the failures into this document only. The default test store and
// the browser's normal image cache stay untouched.
async function portraitFallbacks() {
  const home = async () => {
    await screen("ask");
    await page.click("header > button", { label: "回到 三猫 大厅" });
    await screen("hall");
  };
  // Hold the portrait's own decode promise so this is a real early stroke,
  // even with a hot image cache. Leave the CSS background alone.
  await page.evaluate(() => {
    const decode = HTMLImageElement.prototype.decode;
    const held = new Promise(resolve => { pavilionTest.resumePortrait = resolve; });
    HTMLImageElement.prototype.decode = async function() {
      if (this.src.endsWith("/tarot.webp")) await held;
      return decode.call(this);
    };
    pavilionTest.restoreDecode = () => {
      HTMLImageElement.prototype.decode = decode;
      pavilionTest.resumePortrait();
    };
  });
  try {
    await page.click('[aria-label="月见 · 塔罗"]', { label: "模拟 近景 等待解码" });
    await screen("ask");
    // The loading canvas is intentionally hidden until the portrait is ready.
    await page.waitForFunction(() => !!document.querySelector('[data-body="loading"]'));
    await page.click("[data-pet]", { label: "解码前 抚摸 月见" });
    assert.equal((await questions()).length, 2);
    await page.evaluate(() => pavilionTest.resumePortrait());
    await wait('[data-body="pet"]');
    assert.equal((await questions()).length, 2);
    console.log("解码前触摸在首个姿态生效，题组只换一次");
  } finally {
    await page.evaluate(() => pavilionTest.restoreDecode());
  }
  await home();
  await page.evaluate(() => {
    const Original = window.Image;
    const originalFetch = window.fetch;
    window.fetch = function (url, options) {
      if (options?.cache === "only-if-cached") {
        pavilionTest.cacheMiss = true;
        return Promise.reject(new TypeError("Test cache miss"));
      }
      return originalFetch.call(this, url, options);
    };
    window.Image = class extends Original {
      set src(url) {
        if (url.endsWith("/lot-lids.webp")) {
          pavilionTest.showLids = () => { super.src = url; };
        } else super.src = url;
      }
      get src() { return super.src; }
    };
    pavilionTest.restoreImage = () => {
      window.Image = Original;
      window.fetch = originalFetch;
    };
  });
  try {
    await page.click('[aria-label="上上 · 摇签"]', { label: "模拟 眼皮 晚到" });
    await screen("ask");
    await wait('[data-body="greet"]');
    await wait('[data-lid] canvas[data-material="local"]');
    assert.ok(await page.evaluate(() => pavilionTest.cacheMiss));
    await page.click("[data-pet]", { label: "等候 时 摸头" });
    assert.equal((await questions()).length, 2);
    await page.evaluate(() => pavilionTest.showLids());
    await page.waitForFunction(() =>
      document.querySelectorAll('[data-lid] canvas[data-material="lot"]').length === 2);
    assert.equal((await questions()).length, 2);
  } finally {
    await page.evaluate(() => pavilionTest.restoreImage());
  }
  await home();
  await page.evaluate(() => {
    const original = window.Worker;
    window.Worker = undefined;
    pavilionTest.restoreWorker = () => { window.Worker = original; };
  });
  try {
    await page.click('[aria-label="玄机 · 六爻"]', { label: "查看 后备 猫像" });
    await screen("ask");
    await wait('[data-body="fallback"]');
    await wait('[data-lid] canvas[data-material="coins"]');
    await page.click("[data-pet]", { label: "检查 摸头 换题" });
    assert.equal((await questions()).length, 2);
  } finally {
    await page.evaluate(() => pavilionTest.restoreWorker());
  }
  await home();
}

async function allInvitations(today) {
  const saved = await visits();
  await device(true);
  await page.cdp("Emulation.setDeviceMetricsOverride", {
    width: 320, height: 568, mobile: true, deviceScaleFactor: 1,
  });
  const alternate = today === "2028-02-29" ? "2024-02-29" : "2028-02-29";
  let total = 0;
  for (const [index, method] of ["lot", "coins", "tarot"].entries()) {
    await meet(index + 1);
    for (const date of [today, alternate]) {
      if (date !== today) {
        // Close the last pet exchange and return to the initial group.
        await tap("[data-pet]");
        await tap("[data-calendar]");
        await wait("#date");
        await page.snapshot();
        await page.fill("#date", date);
        await tap("[data-calendar]");
      }
      const seen = new Set();
      for (let group = 0; group < 4; group++) {
        if (group) await tap("[data-pet]");
        const options = await questions();
        assert.equal(options.length, group === 0 ? 3 : 2);
        for (const [i, question] of options.entries()) {
          assert.ok(question && !seen.has(question), method + " has a repeated prompt: " + question);
          seen.add(question);
          await tap('[data-suggestion]:nth-of-type(' + (i + 1) + ')');
          await screen("ritual");
          const actual = await page.evaluate(() => pavilionTest.first.at(-1));
          assert.deepEqual(actual, { method, title: question, instrument: ["上上的签筒", "玄机的六爻", "月见的塔罗牌桌"][index] });
          await tap("[data-cancel]");
          await screen("ask");
          assert.deepEqual(await questions(), options);
          assert.ok(await page.evaluate(d => document.querySelector("[data-calendar]").ariaLabel.includes(d), date));
          total++;
        }
      }
      assert.equal(seen.size, 9);
    }
    await tap("header > button");
    await screen("hall");
  }
  assert.equal(total, 54);
  assert.deepEqual(await visits(), saved);
  assert.deepEqual(await page.evaluate(() => pavilionTest.errors), []);
  console.log("54 次提问和取消通过，题组与日期保留，签匣未变动");
}

// A late illustration and an unanswered request must not delay the flip.
// Keep both under test control in this document, without calling a provider.
async function checkTarotModel() {
  await device(false);
  await screen("hall");
  await page.evaluate(() => {
    const fetch = window.fetch.bind(window);
    const image = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
    const pending = new Map();
    const images = HTMLImageElement.prototype;
    const suspend = (el, url) => {
      if (!url.includes("/art/tarot/tarot-")) return false;
      pending.set(el, url);
      return true;
    };
    // The renderer can use either setAttribute or the reflected src property.
    images.setAttribute = function (name, value) {
      if (name === "src" && suspend(this, value)) return;
      Element.prototype.setAttribute.call(this, name, value);
    };
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      ...image,
      set(url) {
        if (!suspend(this, url)) image.set.call(this, url);
      },
    });
    pavilionTest.releaseImages = () => {
      delete images.setAttribute;
      Object.defineProperty(images, "src", image);
      for (const [el, url] of pending) if (el.isConnected) image.set.call(el, url);
      pending.clear();
    };
    window.fetch = async (url, options) => {
      if (url !== "/api/consult") return fetch(url, options);
      pavilionTest.sent = JSON.parse(options.body).outcome;
      return new Response(new ReadableStream({
        start(controller) {
          pavilionTest.reply = row => controller.enqueue(new TextEncoder().encode(JSON.stringify(row) + "\n"));
        },
      }));
    };
    pavilionTest.restoreFetch = () => { window.fetch = fetch; };
  });
  try {
    await page.click('button[aria-label="请神"]', { label: "配置 模拟 回答" });
    const field = 'dialog[open] input[name="apiKey"]';
    await wait(field);
    await page.snapshot();
    await page.fill(field, "fake-key-for-local-qa");
    await page.click('dialog[open] button[type=submit]', { label: "使用 模拟 配置" });
    await page.waitForSelector("dialog[open]", { state: "hidden" });
    await screen("hall");
    await page.click('button[aria-label="月见 · 塔罗"]', { label: "测试 有模型 翻牌" });
    await screen("ask");
    const question = (await questions())[0];
    await page.click('loc=role:button[name="' + question + '"]', { label: "选取 测试 问题" });
    await checkFan();
    await page.snapshot();
    await page.focus('[data-tarot-slot="11"]');
    await page.keyboard.press("Enter");
    await wait('[data-phase="picked"]');
    await page.evaluate(() => {
      const card = document.querySelector('[data-focused="true"]');
      card.addEventListener("keydown", () => {
        const start = performance.now();
        const observer = new MutationObserver(() => {
          const result = document.querySelector("[data-answer]");
          if (!result) return;
          observer.disconnect();
          const article = result.querySelector("article");
          pavilionTest.landing = {
            after: performance.now() - start,
            hidden: getComputedStyle(article).opacity === "0",
            controlsHidden: getComputedStyle(article.querySelector("button")).visibility === "hidden",
            moving: result.querySelector("[data-omen] > div").getAnimations().length > 0,
          };
        });
        observer.observe(document.querySelector("main"), { subtree: true, childList: true });
      }, { once: true });
    });
    await page.keyboard.press("ArrowLeft");
    await screen("answer");
    const landing = await page.evaluate(() => pavilionTest.landing);
    assert.ok(landing.after < 600 && landing.moving && landing.hidden && landing.controlsHidden, JSON.stringify(landing));
    await page.waitForFunction(() => getComputedStyle(document.querySelector("[data-answer] article")).opacity === "1");
    const view = await page.evaluate(() => {
      const intro = document.querySelector('[aria-label="基础牌义"]');
      return {
        sent: pavilionTest.sent,
        side: intro.querySelector("[data-card-meaning]").dataset.cardMeaning,
        count: document.querySelectorAll("[data-answer] [data-card-meaning]").length,
        question: document.querySelector("[data-question]").innerText,
        afterReply: !!document.querySelector("[data-ai-reading] + details") && !intro.open,
        focus: document.activeElement.ariaLabel,
        fallback: document.querySelector("[data-omen]").innerText.includes("插画暂未载入"),
      };
    });
    assert.ok(view.question.includes(question));
    assert.ok(view.afterReply);
    assert.equal(view.count, 1);
    assert.equal(view.side, view.sent.reversed ? "reversed" : "upright");
    assert.match(view.focus, /^查看牌义/);
    assert.ok(view.fallback, "The pending artwork should be replaced by a text card");
    await page.evaluate(() => {
      pavilionTest.releaseImages();
      pavilionTest.reply({ content: "测试回答第一段。" });
    });
    await page.waitForFunction(() => document.querySelector("[data-question] + div").innerText.includes("测试回答第一段。")
      && !document.querySelector("[data-omen]").innerText.includes("插画暂未载入"));
    await page.evaluate(() => {
      pavilionTest.reply({ content: "\n\n第二段。" });
      pavilionTest.reply({ done: true });
    });
    await wait("[data-return]");
    const [saved] = await visits();
    assert.equal(saved.isDemo, false);
    assert.equal(saved.content, "测试回答第一段。\n\n第二段。");
    assert.deepEqual(saved.outcome, view.sent);
    assert.deepEqual(await page.evaluate(() => pavilionTest.errors), []);
    console.log("通过键盘翻牌、慢图、流式解读与签匣核对", landing);
  } finally {
    await page.evaluate(() => {
      pavilionTest.releaseImages();
      pavilionTest.restoreFetch();
    });
  }
}

try {
  await device(false);
  await page.goto(origin + "/");
  await page.waitForFunction(() => !!document.querySelector("[data-wall]")?.style.width);
  assert.ok(await page.evaluate(() => !!window.pavilionTest && !(localStorage instanceof Storage)));
  await screen("gate");
  assert.match(await page.title(), /上玄月/);
  assert.equal(await page.evaluate(() => document.querySelector("[data-gate-title]")?.innerText), "上玄月");
  const checkNavigation = async () => {
    assert.equal(await page.evaluate(() =>
      document.querySelector('a[href*="/classic"]') === null &&
      !document.body.innerText.includes("经典问卦")), true);
  };
  await checkNavigation();
  for (const [label, action] of [
    ["上玄月 · 入阁指南", "查看 入阁 指南"],
    ["签匣", "查看 本地 签匣"],
    ["请神", "查看 模型 设置"],
  ]) {
    await page.click('button[aria-label="' + label + '"]', { label: action });
    await wait("dialog[open]");
    if (label === "上玄月 · 入阁指南") {
      const guide = await page.evaluate(() => document.querySelector("dialog[open]").innerText);
      for (const text of ["初访上玄月", "上上陪你摇签", "玄机", "月见"]) assert.ok(guide.includes(text), text);
    }
    if (label === "请神") await wait('dialog[open] input[type="password"]');
    await page.snapshot();
    await checkNavigation();
    if (label === "请神") {
      await checkBack("dialog[open] .back-link", "返回上玄月");
      await page.click("dialog[open] .back-link", { label: "返回 阁门 画面" });
    } else await page.keyboard.press("Escape");
    await page.waitForSelector("dialog[open]", { state: "hidden" });
    await screen("gate");
  }
  assert.equal((await page.fetch("/classic")).status, 404);
  assert.equal((await page.fetch("/api/oracle", {
    method: "POST", headers: { "content-type": "application/json" }, body: "{}",
  })).status, 404);
  console.log("门外、指南、签匣和请神已无旧入口，旧页面和接口均返回 404");
  await checkModelSave();
  await checkAtlas();
  const today = await page.evaluate(() => {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(x => String(x).padStart(2, "0")).join("-");
  });
  await page.click('[aria-label="推门进入上玄月"]', { label: "推门 进入 上玄月" });
  await screen("hall");
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("[data-wall] button b")]
    .map(el => el.textContent)), ["上上", "玄机", "月见"]);
  await checkBack("header > button", "返回门外");
  await page.click("header > button", { label: "返回 门外 查看" });
  await screen("gate");
  await page.click('[aria-label="推门进入上玄月"]', { label: "再次 进入 猫阁" });
  await screen("hall");
  await checkIntro(1);
  await page.focus('[data-wall] button:first-of-type');
  await page.keyboard.down("ArrowRight");
  try {
    await wait('[data-seat="2"] [data-meet]:focus');
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  await checkIntro(2);
  await page.keyboard.press("Enter");
  await screen("ask");
  await wait('[data-screen="ask"][data-host="tarot"]');
  await checkBack("header > button", "返回阁中");
  await page.click("header > button", { label: "返回 三猫 大厅" });
  await screen("hall");
  await page.click('[aria-label="上上 · 摇签"]', { label: "找 上上 摇签" });
  await screen("ask");
  const first = await questions();
  assert.equal(first.length, 3);
  assert.match(first[0], /今天.*运势/);
  assert.equal(await page.evaluate(() => document.querySelector("[data-ask] form, #question, #date") === null), true);
  await page.click('loc=role:button[name="' + first[0] + '"]', { label: "选 今日 运势" });
  await screen("ritual");
  await checkBack("[data-cancel]", "收起并返回提问");
  await page.waitForFunction(() => pavilionTest.arrivals[0]?.visible &&
    performance.now() - pavilionTest.arrivals[0].start > 630);
  await page.click('loc=role:button[name="摇一签"]', { label: "轻摇 竹签 筒" });
  await wait('[data-phase="pick"]');
  const bamboo = await page.evaluate(() => {
    const pattern = el => {
      const image = el.querySelector("img");
      return [image.style.transform, image.nextElementSibling.style.cssText].join("|");
    };
    const slots = [...document.querySelectorAll("[data-lot-slot]")].map(pattern);
    const picked = document.querySelector("[data-drawn-slot]");
    return { count: new Set(slots).size, match: slots[Number(picked.dataset.drawnSlot)] === pattern(picked) };
  });
  assert.deepEqual(bamboo, { count: 12, match: true });
  await checkRepeatedEnter('section[data-phase="pick"] > :last-child button');
  assert.equal((await visits()).length, 0);
  await page.snapshot();
  await page.click('loc=role:button[name="拾起竹签"]', { label: "拾起 竹签 看结果" });
  await wait('section[data-phase="show"] [data-drawn-slot]');
  const revealed = await page.evaluate(() => ({
    stick: document.querySelector("[data-drawn-slot]").innerText.trim(),
    hint: document.querySelector('section[data-phase="show"] [role="status"]').innerText.trim(),
  }));
  assert.match(revealed.stick, /^第[壹贰叁肆伍陆柒捌玖拾佰]{1,3}签$/);
  assert.equal(revealed.hint, revealed.stick);
  console.log("竹签与提示签号一致", revealed.stick);
  await screen("answer");
  await wait('[data-answer][data-landing="lot"] [data-omen] [data-verse]');
  await page.evaluate(() => Promise.all(document.querySelector("[data-omen]").getAnimations().map(a => a.finished)));
  const slip = await page.evaluate(async () => {
    await document.fonts.ready;
    const card = document.querySelector("[data-omen]");
    const verse = card.querySelector("[data-verse]");
    const mark = card.querySelector("[data-seal]");
    const bounds = card.getBoundingClientRect(), seal = mark?.getBoundingClientRect();
    return {
      number: card.querySelector("small").innerText.trim(),
      verses: card.querySelectorAll("[data-verse]").length,
      interactive: !!card.closest("button, [role=button], [tabindex]"),
      font: getComputedStyle(verse).fontFamily,
      weight: getComputedStyle(verse).fontWeight,
      oldFontRequested: performance.getEntriesByType("resource").some(r => r.name.includes("xuanhe-shoujin")),
      corner: !seal || seal.x > bounds.x + bounds.width / 2 && seal.bottom < bounds.bottom &&
        seal.top > verse.getBoundingClientRect().bottom,
    };
  });
  assert.equal(slip.number, revealed.stick);
  assert.equal(slip.verses, 4);
  assert.equal(slip.interactive, false);
  assert.match(slip.font, /Slip Kai.*LXGW WenKai/);
  assert.equal(slip.weight, "600");
  assert.equal(slip.oldFontRequested, false);
  assert.ok(slip.corner);
  await checkBack("header > button", "返回阁中");
  assert.equal(await page.evaluate(() => document.querySelector("[data-return]").innerText.trim()), "回到阁中");
  assert.equal((await visits())[0].date, today);
  assert.equal((await visits())[0].question, first[0]);
  await page.click("[data-verse] >> nth=2", { label: "检查 静态 签诗" });
  assert.equal(await page.evaluate(() => !!document.querySelector("dialog[open]")), false);
  assert.doesNotMatch(await page.evaluate(() => document.querySelector("[data-answer]").innerText), /逐联读签诗/);
  console.log("静态清楷签诗、中文签号与朱文印通过");
  await page.click("[data-return]", { label: "读完 回到 阁中" });

  await device(true);
  await meet(2);
  assert.equal((await questions()).length, 3);
  await tap("[data-calendar]");
  await wait("#date");
  await page.snapshot();
  assert.equal(await page.evaluate(() => document.querySelector("#date").value), today);
  await page.fill("#date", "2024-02-29");
  await tap("[data-calendar]");
  assert.equal(await page.evaluate(() => document.querySelector("[data-calendar]").innerText.trim()), "2024-02-29");
  await tap("[data-counter=coins]");
  await wait("#question:focus");
  await page.snapshot();
  const draft = "明天要和同事聊聊吗？";
  await page.keyboard.insertText(draft);
  await tap("[data-pet]");
  const pair = await questions();
  assert.equal(pair.length, 2);
  assert.doesNotMatch(pair.join(""), /今年|现在|明天|今天/);
  await tap("[data-suggestion]");
  await tap("[data-cancel]");
  await screen("ask");
  assert.deepEqual(await questions(), pair);
  await tap("[data-write]");
  await wait("#question:focus");
  assert.equal(await page.evaluate(() => document.querySelector("#question").value), draft);
  await tap("[data-choices]");
  await tap("[data-suggestion]:nth-of-type(2)");
  const reading = await sixThrows();
  assert.equal(reading.date, "2024-02-29");
  assert.equal(reading.question, pair[1]);
  assert.equal(reading.outcome.lines.length, 6);
  await tap('[data-passage="3"]');
  await wait('[data-toss="4"][aria-pressed="true"]');
  await page.snapshot({ scope: "full_page" });
  for (const [i, faces] of reading.tosses.entries()) {
    await page.click('[data-toss="' + (i + 1) + '"]', { label: "核对 铜钱 顺序" });
    await wait('[data-toss="' + (i + 1) + '"][aria-pressed="true"]');
    const displayed = await page.evaluate(() => Array.from(
      document.querySelectorAll('[data-insight="coins"] img'),
      img => img.src.endsWith("/coin-head.webp") ? "字" : "背",
    ).join(""));
    assert.equal(displayed, faces);
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { state: "hidden" });
  console.log("第四爻直达和六次字背顺序回放通过");
  await page.snapshot({ scope: "full_page" });
  await page.click('loc=role:button[name="回到阁中"]', { label: "离开 玄机 桌前" });

  await meet(3);
  await tap("[data-counter=tarot]");
  await wait("#question:focus");
  await page.snapshot();
  await page.keyboard.insertText(draft);
  await tap('[data-counter=tarot][data-ready=true]');
  await screen("ritual");
  assert.equal(await page.evaluate(() => document.querySelector("main h1").innerText.trim()), draft);
  await tap("[data-cancel]");
  await tap("[data-silent]");
  await screen("ritual");
  await checkFan();
  await checkSweepThenEnter();
  await tap('[data-phase="fan"] [data-tarot-slot="20"]');
  await wait('[data-phase="picked"]');
  await page.snapshot();
  assert.equal(await page.evaluate(() => document.querySelector('[data-phase="picked"]').lastElementChild.innerText.trim()), "换一张");
  await tap('[data-phase="picked"] [data-focused="true"]');
  await screen("answer");
  const records = await visits();
  assert.equal(records.length, 3);
  assert.ok(records.every(r => r.isDemo));
  assert.equal(records[0].question, "心中默念");
  assert.equal(records[0].date, today);
  assert.ok(!JSON.stringify(records).includes(draft));
  assert.equal(records[0].content, "");
  const { index, reversed } = records[0].outcome;
  const readLocal = () => page.evaluate(() => [...document.querySelectorAll(
    "[data-answer] [data-question], [data-answer] [data-card-meaning]",
  )].map(node => ({ side: node.dataset.cardMeaning ?? "question", text: node.innerText })));
  const local = await readLocal();
  assert.deepEqual(local.map(el => el.side), ["question", reversed ? "reversed" : "upright"]);
  assert.equal(local[0].text, today + " · 心中默念");
  assert.ok(local[1].text.length > 100);
  assert.equal(await page.evaluate(() => document.querySelector("[data-answer] h2").innerText),
    reversed ? "逆位解读" : "正位解读");
  await tap('[data-answer] button[aria-label^="查看牌义"]');
  await wait("dialog[open] [data-card-meaning]");
  const detail = () => page.evaluate(() => {
    const dialog = document.querySelector('dialog[open]');
    const image = dialog.querySelector('[data-tarot-index]');
    return {
      buttons: [...dialog.querySelectorAll("button")].map(b => b.ariaLabel || b.innerText),
      text: [...dialog.querySelectorAll("[data-card-meaning]")].map(el => el.innerText),
      fixed: [Number(image.dataset.tarotIndex), image.dataset.reversed === "true"],
      extras: !!dialog.querySelector("details, nav, dialog, figcaption, h4"),
    };
  });
  const expectedLayout = {
    buttons: ["关闭", "正位", "逆位"],
    fixed: [index, reversed], extras: false,
  };
  assert.deepEqual(await detail(), { ...expectedLayout, text: [local[1].text] });
  await page.snapshot({ scope: "full_page" });
  await page.click("dialog[open] [role=group] button[aria-pressed=false]", { label: "切换 正逆 牌义" });
  const opposite = reversed ? "upright" : "reversed";
  await wait('dialog[open] [data-card-meaning="' + opposite + '"]');
  const { text: switched, ...layout } = await detail();
  assert.equal(switched.length, 1);
  assert.ok(switched[0].length > 100 && switched[0] !== local[1].text);
  assert.deepEqual(layout, expectedLayout);
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { state: "hidden" });
  await screen("answer");
  assert.deepEqual(await readLocal(), local);
  assert.deepEqual(await visits(), records);
  await page.snapshot({ scope: "full_page" });
  await page.click('loc=role:button[name="回到阁中"]', { label: "离开 月见 桌前" });
  await meet(2);
  const hint = '[data-pet] [data-hint="true"]';
  assert.ok(await page.evaluate(s => {
    const badge = document.querySelector(s).getBoundingClientRect();
    const face = document.querySelector("[data-pet]").getBoundingClientRect();
    return badge.left >= face.right && badge.right <= innerWidth;
  }, hint), "The mobile prompt must stay beside the cat");
  await tap(hint);
  assert.equal((await questions()).length, 2);
  await tap("[data-silent]");
  const silent = await sixThrows();
  assert.equal(silent.outcome.method, "coins");
  assert.equal(silent.question, "心中默念");
  const moved = silent.outcome.lines.filter(n => n === 6 || n === 9).length;
  await wait("[data-coin-reading]");
  const result = await page.evaluate(() => ({
    count: document.querySelectorAll("[data-moving-line]").length,
    tabs: document.querySelectorAll("[data-coin-reading] nav button").length,
    details: document.querySelectorAll('[data-coin-reading] [aria-haspopup="dialog"]').length,
    sample: document.querySelector("[data-coin-reading] a") !== null,
  }));
  assert.deepEqual(result, { count: moved, tabs: moved ? 3 : 1, details: moved ? 2 : 1, sample: false });
  await page.click('[data-coin-reading] nav button:first-child', { label: "核对 本卦 解读" });
  assert.ok(await page.evaluate(text => document.querySelector("#coin-panel").innerText.includes(text), silent.content));
  assert.equal((await visits()).length, 4);
  await page.snapshot({ scope: "full_page" });
  await page.click("[data-return]", { label: "看完 卦象 回阁" });
  await device(false);
  for (const host of ["玄机 · 六爻", "月见 · 塔罗"]) {
    await screen("hall");
    await page.click('button[aria-label="' + host + '"]', { label: "检查 猫仙 转场" });
    await screen("ask");
    await wait('[data-body="greet"]');
    await page.waitForFunction(() => document.querySelectorAll('[data-lid] canvas[data-material]').length === 2);
    await page.click('[data-silent]', { label: "默念 后 入桌" });
    await screen("ritual");
    await page.waitForFunction(() => {
      const latest = pavilionTest.arrivals.at(-1);
      return latest?.visible && performance.now() - latest.start > 640;
    });
    if (host === "月见 · 塔罗") {
      await checkFan();
      await page.snapshot();
      await page.click('loc=role:button[name="重新洗牌"]', { label: "重新 洗牌 验证" });
      await wait('[data-phase="stack"]');
      await checkFan();
      await page.snapshot();
      await page.focus('[data-tarot-slot="11"]');
      await page.keyboard.press("Home");
      await page.keyboard.press("Enter");
      await wait('[data-phase="picked"] [data-tarot-slot="0"][data-focused=true]');
      await page.snapshot();
      await page.keyboard.press("Escape");
      await wait('[data-phase="fan"]');
    }
    await page.click("[data-cancel]", { label: "收起 桌上 器物" });
    await screen("ask");
    await page.click("header > button", { label: "返回 猫仙 大厅" });
  }
  await screen("hall");
  assert.equal((await visits()).length, 4, "Previewing a table must not save a reading");
  await portraitFallbacks();
  const qa = await page.evaluate(() => ({
    first: pavilionTest.first, errors: pavilionTest.errors, arrivals: pavilionTest.arrivals,
  }));
  assert.equal(qa.arrivals.length, 3);
  assert.equal(qa.arrivals[2].backs, 3);
  for (const cut of qa.arrivals) {
    assert.ok(cut.visible && cut.frames >= 2);
    assert.equal(cut.ghosts + cut.gaps + cut.overlaps + cut.crop, 0, JSON.stringify(cut));
  }
  assert.deepEqual(qa.errors, []);
  assert.deepEqual(qa.first.map(f => f.instrument), [
    "上上的签筒", "玄机的六爻", "玄机的六爻", "月见的塔罗牌桌",
    "月见的塔罗牌桌", "玄机的六爻", "玄机的六爻", "月见的塔罗牌桌",
  ]);
  console.log("三条转场采样", qa.arrivals);
  console.log("通过三猫场景问答、首帧道具、触屏、闰日、取消和默念草稿隔离", qa.first);
  await allInvitations(today);
  await checkTarotModel();
  await checkLotSeals();
} finally {
  await page.cdp("Page.removeScriptToEvaluateOnNewDocument", init);
  await page.cdp("Emulation.clearDeviceMetricsOverride");
  await page.cdp("Emulation.setTouchEmulationEnabled", { enabled: false });
  await page.cdp("Emulation.setEmulatedMedia", { features: [] });
}
