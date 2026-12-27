// node scripts/ego-suite.mjs game-tarot-ui | ego-browser nodejs
const failures = [];

async function check(width, height, touch) {
  saved = {};
  const page = await fixture(failures);
  await page.setViewport({ width, height, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  page.setDefaultTimeout(12_000);
  await page.goto();
  await page.until(() => Boolean(document.querySelector("[data-wall]")?.style.width));
  await page.click('[aria-label="推门进入上玄月"]');
  await page.waitForSelector("[data-wall] button[aria-label='月见 · 塔罗']");
  await page.one("[data-wall] button[aria-label='月见 · 塔罗']", el => el.click());
  await page.waitForSelector("[data-ask] [data-suggestion]", { visible: true });
  assert.equal(await page.many("[data-ask] [data-suggestion]", buttons => buttons.length), 3);
  assert.equal(await page.exists("[data-ask] #question"), null, "Writing a question is optional");
  const suggestion = await page.one("[data-ask] [data-suggestion]", el => el.innerText.trim());
  if (touch) {
    await page.tap("[data-ask] [data-suggestion]");
  } else {
    await page.click("[data-ask] [data-write]");
    await page.waitForSelector("#question:focus");
    // The mouse remains at the question field's old location throughout this
    // keyboard-only draw. Placement alone must not claim a different card.
    await page.click("#question");
    await page.keyboard.insertText("我该主动吗");
    await page.keyboard.press("Enter");
  }
  const fan = '[aria-label="月见的塔罗牌桌"][data-phase="fan"]';
  await page.waitForSelector(fan);
  assert.equal(await page.one("[data-screen=ritual] h1", el => el.innerText.trim()), touch ? suggestion : "我该主动吗");
  await page.until(() => document.querySelector("[data-tarot-slot]")?.offsetWidth > 0);
  await page.evaluate(() => document.fonts.ready);
  const raisedCard = fan + ' [data-hot="true"]';
  const middle = touch ? 5 : 11;
  async function checkPreview(slot) {
    const raised = await page.many(fan + ' [data-hot="true"]', cards => cards.map(card => ({
      slot: Number(card.dataset.tarotSlot),
      lifted: new DOMMatrix(getComputedStyle(card.firstElementChild).transform).f < 0,
      tabbable: card.tabIndex === 0,
    })));
    assert.deepEqual(raised, [{ slot, lifted: true, tabbable: true }], "One visible preview matches the keyboard target");
    assert.equal(await page.one(raisedCard, el => el.ariaLabel), "抽出第 " + (slot + 1) + " 张牌");
    assert.equal(await page.one(fan, el => el.lastElementChild.innerText.trim()), "重新洗牌");
  }
  async function tapPutBack() {
    const putBack = await page.find(() => [...document.querySelectorAll('[data-phase="picked"] button')]
      .find(button => button.textContent === "换一张"));
    await page.tap(putBack);
    await page.waitForSelector(fan);
  }
  async function checkShuffle() {
    const shuffle = await page.find(selector => [...document.querySelectorAll(selector)]
      .find(button => button.textContent === "重新洗牌"), {}, fan + " button");
    if (touch) await page.tap(shuffle);
    else await page.click(shuffle);
    await page.waitForSelector(fan);
    await checkPreview(middle);
    if (touch) await page.tap(raisedCard);
    else await page.click(raisedCard);
    await page.waitForSelector('[data-phase="picked"] [data-focused="true"][data-tarot-slot="' + middle + '"]');
    assert.equal(await page.one('[data-phase="picked"]', el => el.lastElementChild.innerText.trim()), "换一张");
    if (touch) await tapPutBack();
    else await page.keyboard.press("Escape");
    await page.waitForSelector(fan);
    await checkPreview(middle);
  }
  await checkPreview(middle);
  const slots = await page.many("[data-tarot-slot]", buttons =>
    buttons.map(el => {
      const rect = el.getBoundingClientRect();
      const x = Math.round(rect.left + rect.width / 2);
      const y = Math.round(rect.top + rect.height / 2);
      const point = document.elementFromPoint(x, y);
      return { x, y, width: el.offsetWidth, slot: Number(point?.closest("[data-tarot-slot]")?.dataset.tarotSlot) };
    }),
  );
  assert.deepEqual(slots.map(s => s.slot), Array.from({length: 22}, (_, i) => i), width + "px hand");
  const bounds = await page.many(fan + " button:not([data-tarot-slot])", list => list.every(el => {
    const rect = el.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight;
  }));
  assert.equal(bounds, true, "All controls fit");
  if (touch) {
    const records = () => page.evaluate(() => JSON.parse(localStorage.getItem("catoracle.visits.v1") ?? "[]"));
    const before = await records();
    await checkShuffle();
    const returned = [];
    const draw = '[data-phase="picked"] [data-focused="true"]';
    for (const {x, y, slot} of slots) {
      await page.tapAt(x, y);
      await page.waitForSelector(draw);
      const card = await page.one(draw, el => ({
        slot: Number(el.dataset.tarotSlot),
        index: Number(el.querySelector("[data-tarot-index]").dataset.tarotIndex),
        reversed: el.querySelector("[data-tarot-index]").dataset.reversed === "true",
      }));
      assert.equal(card.slot, slot, "slot " + slot + " must be directly selectable");
      returned.push(card);
      await tapPutBack();
      await checkPreview(slot);
    }
    assert.equal(new Set(returned.map(card => card.index)).size, 22, "No card may move to another slot on preview");
    await page.touch("touchStart", slots[16].x, slots[16].y);
    await page.touch("touchMove", slots[16].x, slots[16].y - 38);
    await page.waitForSelector(fan + ' [data-tarot-slot="16"][data-pull="true"]');
    assert.equal(await page.one(fan + " [role=status]", el => el.textContent), "松手，抽出第 17 张");
    await page.touch("touchEnd");
    await page.waitForSelector(draw + '[data-tarot-slot="16"]');
    await tapPutBack();
    await checkPreview(16);
    assert.equal((await records()).length, before.length);
    async function sweepFromEdge(last, fraction, target) {
      const start = slots[last], end = slots[target];
      const x = Math.round(start.x + fraction * start.width);
      const hit = (x, y) => page.evaluate(([x, y]) =>
        Number(document.elementFromPoint(x, y)?.closest("[data-tarot-slot]")?.dataset.tarotSlot), [x, y]);
      assert.equal(await hit(x, start.y), last);
      await page.touch("touchStart", x, start.y);
      for (let i = 1; i <= 8; i++) {
        await page.touch("touchMove", Math.round(x + (end.x - x) * i / 8), Math.round(start.y + (end.y - start.y) * i / 8));
      }
      await page.touch("touchEnd");
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await hit(end.x, end.y), target);
      assert.equal(await page.one(fan + " [data-hot=true]", el => Number(el.dataset.tarotSlot)), target);
      assert.equal(await page.one(raisedCard, el => el.tabIndex), 0);
    }
    for (const offset of [-0.32, 0, 0.32]) {
      await sweepFromEdge(10, offset, 5);
      await sweepFromEdge(21, offset, 16);
    }
    await page.touch("touchStart", slots[10].x, slots[10].y);
    await page.touch("touchMove", slots[5].x, slots[5].y);
    await page.touch("touchMove", slots[16].x, slots[16].y);
    await page.touch("touchEnd");
    await page.waitForSelector(fan + ' [data-tarot-slot="5"][data-hot="true"]');
    assert.equal((await records()).length, before.length);
    await page.touch("touchStart", slots[1].x, slots[1].y);
    await page.touch("touchMove", slots[7].x, slots[7].y);
    await page.touch("touchEnd");
    await page.waitForSelector(fan + ' [data-tarot-slot="7"][data-hot="true"]');
    await sweepFromEdge(10, 0.32, 7);
    await page.tap(raisedCard);
    const selected = '[data-phase="picked"] [data-tarot-slot="7"]';
    await page.waitForSelector(selected);
    const { x, y, w } = await page.one(selected, el => {
      const r = el.getBoundingClientRect();
      return {x:r.left + r.width/2, y:r.top + r.height/2, w:r.width};
    });
    await page.touch("touchStart", x, y);
    await page.touch("touchMove", x - w * 0.25, y);
    await page.touch("touchEnd");
    assert.ok(await page.exists(selected), "Half turn must not reveal the result");
    const held = await page.one(selected, async element => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const lift = element.querySelector("[data-turn]");
      const shadow = new DOMMatrix(getComputedStyle(lift, "::before").transform);
      return { turn: Number(lift.dataset.turn), skew: shadow.b, fall: shadow.f };
    });
    assert.ok(held.turn < -0.2 && held.turn > -0.4, "Partial turn tracks the finger");
    assert.ok(held.skew > 0 && held.fall > 0, "Raised edge casts a slanted shadow toward the foreground " + JSON.stringify(held));
    await page.touch("touchStart", x, y);
    await page.touch("touchMove", x - w * 0.33, y);
    await page.touch("touchEnd");
    await page.waitForSelector("[data-answer]");
    const saved = await records();
    assert.equal(saved.length, before.length + 1);
    assert.equal(saved[0].question, suggestion);
    assert.deepEqual(saved[0].outcome, { method: "tarot", index: returned[7].index, reversed: returned[7].reversed });
    const result = await page.one("[data-answer] [data-tarot-index]", el => ({
      index: Number(el.dataset.tarotIndex), reversed: el.dataset.reversed === "true",
    }));
    assert.deepEqual(result, { index: returned[7].index, reversed: returned[7].reversed });
  } else {
    const selectedSlot = () => page.evaluate(() => ({
      focus: Number(document.activeElement.dataset.tarotSlot),
      lift: Number(document.querySelector("[data-hot=true]")?.dataset.tarotSlot),
      label: document.activeElement.ariaLabel,
    }));
    await page.keyboard.press("Tab");
    await page.keyboard.press("Home");
    assert.deepEqual(await selectedSlot(), { focus: 0, lift: 0, label: "抽出第 1 张牌" });
    for (const i of [0, 0, 0, 20, 12]) {
      await page.focus('[data-tarot-slot="' + i + '"]');
      await page.keyboard.press("Enter");
      await page.waitForSelector('[data-phase="picked"] [data-focused=true][data-tarot-slot="' + i + '"]');
      await page.keyboard.press("Escape");
      await page.waitForSelector(fan);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.deepEqual(await selectedSlot(), { focus: i, lift: i, label: "抽出第 " + (i + 1) + " 张牌" });
    }
    await page.mouse.move(slots[18].x, slots[18].y);
    await page.waitForSelector('[data-hot="true"][data-tarot-slot="18"]');
    assert.deepEqual(await selectedSlot(), { focus: 18, lift: 18, label: "抽出第 19 张牌" });
    await checkShuffle();
  }
  await page.close();
  console.log(width, height, "passed");
}

try {
  await check(320, 568, true);
  await check(390, 844, true);
  await check(1280, 800, false);
  await check(1440, 900, false);
  assert.deepEqual(failures, []);
} finally { await cleanup(failures); }
