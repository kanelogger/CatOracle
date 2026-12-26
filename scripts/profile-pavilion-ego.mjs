// Run with ego-browser nodejs < scripts/profile-pavilion-ego.mjs against a production build.
// rAF is an interval between browser ticks, not a GPU measurement. Canvas draws
// below count worker frames received by the close-up, not a display refresh rate.
const assert = (await import("node:assert/strict")).default;
const name = "上玄月九项复评", origin = "http://127.0.0.1:3198";
const task = (await listTaskSpaces()).some(s => s.name === name)
  ? await useTaskSpace(name) : await createTaskSpace(name);
const page = task.page("p1");
assert.equal((await task.tabs()).find(t => t.label === "p1")?.openedBy, "agent");
const screenshots = ""; // Optional absolute path to an existing directory, ending in "/".
const shot = async label => {
  if (screenshots) await page.screenshot({path: screenshots + label + ".png"});
};
function install(origin) {
  if (location.origin !== origin) return;
  for (const key of ["localStorage", "sessionStorage"]) {
    const store = new Map();
    Object.defineProperty(window, key, { configurable: true, value: {
      getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem:k => store.delete(k),
    }});
  }
  const qa = window.sceneTest = { errors: [], poses: [], long: [] };
  if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) qa.long.push([entry.startTime,entry.duration]);
    }).observe({type:"longtask"});
  }
  window.addEventListener("error", e => qa.errors.push(e.message));
  window.addEventListener("unhandledrejection", e => qa.errors.push(String(e.reason)));
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function(...args) {
    if (this.canvas.hasAttribute("data-body")) qa.poses.push(performance.now());
    return draw.apply(this, args);
  };
}
const init = await page.cdp("Page.addScriptToEvaluateOnNewDocument", {
  source: "(" + install.toString() + ")(" + JSON.stringify(origin) + ")",
});
const wait = selector => page.waitForSelector(selector, { timeout: 9000 });
const click = async (selector, label) => {
  await wait(selector);
  await page.snapshot();
  await page.click(selector, {label});
};
const screen = name => wait('[data-screen="' + name + '"]');
const sample = async (name, duration) => {
  const result = await page.evaluate(ms => new Promise(resolve => {
    const poses = sceneTest.poses;
    poses.length = 0;
    const stamps = [];
    function tick(t) {
      stamps.push(t);
      if (t - stamps[0] < ms) return requestAnimationFrame(tick);
      const dt = stamps.slice(1).map((v,i) => v - stamps[i]).sort((a,b) => a-b);
      resolve({
        frames: dt.length, p50: +dt[Math.floor(dt.length * .5)].toFixed(1),
        p95: +dt[Math.floor(dt.length * .95)].toFixed(1),
        max: +dt.at(-1).toFixed(1), over50: dt.filter(v=>v>50.1).length,
        ...(poses.length && {poses: poses.length, renderer: document.querySelector("[data-body]")?.dataset.renderer}),
        longTasks: sceneTest.long.filter(([start]) => start >= stamps[0]).length,
      });
    }
    requestAnimationFrame(tick);
  }), duration);
  console.log(name, result);
};
const viewport = async (width, height) => {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width, height, mobile: width < 640, deviceScaleFactor: 1 });
};
const checkEyes = () => page.evaluate(() => {
  const plate = document.querySelector("[data-portrait]"), wall = document.querySelector("[data-wall]");
  const kind = plate.dataset.portrait;
  const [x, y, u, v] = {lot:[380.25,352,527.5,298],coins:[844.5,358.5,461.25,271.5],tarot:[1352.75,381.5,495,313]}[kind];
  const f = getComputedStyle(plate), a = plate.getBoundingClientRect(), b = wall.getBoundingClientRect();
  const s = Math.max(a.width/1672,a.height/941);
  const dx = a.left + (a.width-1672*s)*parseFloat(f.backgroundPositionX)/100 + u*s - (b.left+b.width*x/1672);
  const dy = a.top + (a.height-941*s)*parseFloat(f.backgroundPositionY)/100 + v*s - (b.top+b.height*y/941);
  return +Math.hypot(dx,dy).toFixed(2);
});
const hosts = ["上上 · 摇签", "玄机 · 六爻", "月见 · 塔罗"];
try {
  await page.cdp("Emulation.setEmulatedMedia", {features:[{name:"prefers-reduced-motion",value:"no-preference"}]});
  for (const mobile of [false,true]) {
    const prefix = mobile ? "mobile-" : "desktop-";
    await viewport(...(mobile?[390,844]:[1440,900]));
    await page.goto(origin);
    await page.waitForFunction(() => !!document.querySelector("[data-wall]")?.style.width && !!window.sceneTest);
    await page.evaluate(() => document.body.style.visibility = "hidden");
    await sample(prefix+"control",1900);
    await page.evaluate(() => document.body.style.visibility = "");
    await shot(prefix+"gate");
    await click('[aria-label="推门进入上玄月"]',"进入 三猫 大厅");
    await screen("hall");
    await sample(prefix+"entry",1300);
    await page.waitForFunction(() => document.querySelectorAll("[data-eyes] [data-lid] canvas[data-material]").length === 6);
    const hall = () => page.evaluate(() => ({
      widths: [...document.querySelectorAll("[data-eyes] [data-reflection]")].map(el => el.width),
      loads: performance.getEntriesByType("resource").filter(r => r.name.endsWith("/hall.webp")).length,
    }));
    const baseline = await hall();
    assert.deepEqual(baseline.widths, [240,240,240]);
    await shot(prefix+"hall");
    for (const [i,kind] of ["lot","coins","tarot"].entries()) {
      const label = prefix+kind;
      if (mobile) {
        await click('[data-seat] button[aria-pressed]:nth-of-type('+(i+1)+')',"选择 对话 猫仙");
        await wait('[data-seat="'+i+'"]');
        await click("[data-meet]","走近 猫仙 对话");
      } else await click('[data-wall] [aria-label="'+hosts[i]+'"]',"走近 猫仙 对话");
      await screen("ask");
      await sample(label+"-approach",750);
      await wait('[data-body="greet"]');
      const delta = await checkEyes();
      console.log(label,"pupil error",delta,"px");
      assert.ok(delta < 2, label+" pupil alignment");
      await shot(label);
      await click("[data-pet]","抚摸 猫咪 耳边");
      await wait('[data-body="pet"]');
      await sample(label+"-pet",1200);
      await click("[data-suggestion]:first-of-type","选择 猫仙 问题");
      await screen("ritual");
      await sample(label+"-table",1280);
      await shot(label+"-table");
      if (kind==="lot") {
        await click('[aria-label="摇动签筒"]',"摇签 等待 落签");
        await wait('[data-phase="pick"]');
        await shot(label+"-pick");
        await click('loc=role:button[name="拾起竹签"]',"拾起 竹签 读诗");
      } else if (kind==="coins") {
        for(let n=1;n<=6;n++) {
          await click('[data-phase="ready"] [data-coin-grip="1"]',"掷出 三枚 铜钱");
          if(n===1) await sample(label+"-flight",1050);
          await page.waitForFunction(count => document.querySelectorAll("[data-filled=true]").length===count,n);
        }
      } else {
        await click('[data-phase="fan"] [data-tarot-slot="7"]',"选出 一张 塔罗");
        await wait('[data-phase="picked"]');
        await sample(label+"-pick",570);
        await shot(label+"-pick");
        await click('[data-focused="true"]',"翻开 塔罗 牌面");
      }
      await screen("answer");
      await sample(label+"-reading",1900);

      await page.waitForFunction(() => document.querySelector("[data-answer] canvas")?.width > 300);
      await shot(label+"-answer");
      assert.ok(await page.evaluate(() => document.querySelector("[data-answer]").scrollWidth <= innerWidth+1));
      await click("[data-return]","回到 三猫 大厅");
      await screen("hall");
    }
    await page.waitForFunction(() => document.querySelectorAll("[data-eyes] [data-lid] canvas[data-material]").length === 6);
    assert.deepEqual(await hall(),baseline);
    console.log(prefix+"hall after revisits",baseline);
    console.log(prefix+"long tasks since navigation",await page.evaluate(()=>sceneTest.long));
    assert.deepEqual(await page.evaluate(()=>sceneTest.errors),[]);
  }
} finally {
  await page.cdp("Page.removeScriptToEvaluateOnNewDocument",init);
  await page.cdp("Emulation.clearDeviceMetricsOverride");
  await page.cdp("Emulation.setEmulatedMedia",{features:[]});
}
