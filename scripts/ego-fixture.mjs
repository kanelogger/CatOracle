// Shared by the extended suites. Only the current agent-owned page is instrumented.
const assert = (await import("node:assert/strict")).default;
const { setTimeout: delay } = await import("node:timers/promises");
const { resolve } = await import("node:path");
const { mkdirSync, writeFileSync } = await import("node:fs");
const lotByNumber = n => settings.lots[n - 1];
const lotInscription = n => lotByNumber(n).inscription;
const base = new URL("http://127.0.0.1:3198");
const space = "上玄月九项复评";
const task = (await listTaskSpaces()).some(s => s.name === space)
  ? await useTaskSpace(space) : await createTaskSpace(space);
const tab = task.page("p1");
assert.equal((await task.tabs()).find(t => t.label === "p1")?.openedBy, "agent");

function isolate(origin, saved) {
  if (location.origin !== origin) return;
  for (const key of ["localStorage", "sessionStorage"]) {
    const store = Object.assign(Object.create(null), saved[key]);
    Object.defineProperties(store, {
      getItem: {value: k => store[k] ?? null},
      setItem: {value: (k,v) => { store[k] = String(v); }},
      removeItem: {value: k => { delete store[k]; }},
    });
    Object.defineProperty(window, key, {value: store, configurable: true});
  }
  window.qaErrors = [];
  addEventListener("error", e => qaErrors.push(e.message));
  addEventListener("unhandledrejection", e => qaErrors.push(String(e.reason)));
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.origin !== origin || url.pathname.startsWith("/api/")) {
      qaErrors.push("Blocked unexpected fetch " + url.pathname);
      throw Error("Unexpected network request");
    }
    return realFetch(input, options);
  };
  window.qaWorkers = new Set();
  const terminate = Worker.prototype.terminate;
  Worker.prototype.terminate = function() { qaWorkers.delete(this); return terminate.call(this); };
  window.Worker = class extends Worker {
    constructor(...args) { super(...args); qaWorkers.add(this); }
  };
}

let saved = {}, scripts = [], loaded = false;
const cdpCall = (method, params = {}) => tab.cdp(method, params);
async function initScript(fn, ...args) {
  scripts.push(await cdpCall("Page.addScriptToEvaluateOnNewDocument", {
    source: "(" + fn + ")(..." + JSON.stringify(args) + ")",
  }));
}
async function capture(errors) {
  if (!loaded) return;
  const state = await tab.evaluate(() => ({
    errors: window.qaErrors, localStorage: {...localStorage}, sessionStorage: {...sessionStorage},
  }));
  errors.push(...state.errors);
  saved = {localStorage: state.localStorage, sessionStorage: state.sessionStorage};
}
async function cleanup(errors) {
  try { await capture(errors); } finally {
    loaded = false;
    for (const id of scripts.splice(0)) await cdpCall("Page.removeScriptToEvaluateOnNewDocument", id);
    await cdpCall("Network.setBlockedURLs", {urls: []});
    await cdpCall("Network.setCacheDisabled", {cacheDisabled:false});
    await cdpCall("Emulation.clearDeviceMetricsOverride");
    await cdpCall("Emulation.setTouchEmulationEnabled", {enabled:false});
    await cdpCall("Emulation.setEmulatedMedia", {features:[]});
    await cdpCall("Emulation.setTimezoneOverride", {timezoneId:""});
  }
  assert.deepEqual(errors, []);
}
async function fixture(errors, missingLids = false) {
  const hooks = [];
  let timeout = 15000;
  await cdpCall("Network.enable");
  await cdpCall("Network.setBlockedURLs", {urls: [base.origin + "/api/*", "https://*", ...(missingLids ? ["*-lids.webp"] : [])]});
  async function navigate(reload) {
    await capture(errors);
    for (const id of scripts.splice(0)) await cdpCall("Page.removeScriptToEvaluateOnNewDocument", id);
    await initScript(isolate, base.origin, saved);
    for (const args of hooks) await initScript(...args);
    if (reload) await tab.reload(); else await tab.goto(base.href);
    loaded = true;
    assert.ok(await tab.evaluate(() => Array.isArray(window.qaErrors) && !(localStorage instanceof Storage)));
    await tab.snapshot();
  }
  const touch = (type, x, y) => cdpCall("Input.dispatchTouchEvent", {type, touchPoints:type === "touchEnd" ? [] : [{x,y}]});
  const tapAt = async (x,y) => { await touch("touchStart",x,y); await touch("touchEnd"); };
  const click = async selector => {
    await tab.snapshot();
    await tab.click(selector.includes(" >> ") ? selector : selector + " >> nth=0", {label:"点击 游戏 控件"});
  };
  const tap = async selector => {
    await tab.snapshot();
    const [x,y] = await tab.evaluate(s => {
      const el = document.querySelector(s);
      el.scrollIntoView({block:"nearest", behavior:"instant"});
      const b = el.getBoundingClientRect();
      const x = b.x + b.width/2, y = b.y + b.height/2;
      if (!el.contains(document.elementFromPoint(x,y))) throw Error("Touch target covered: " + s);
      return [x,y];
    }, selector);
    await tapAt(x,y);
  };
  // The callbacks below are test code. Pass data as JSON, never executable user input.
  const query = (all, selector, fn, ...args) => tab.evaluate(
    "(" + fn + ")(" + (all ? "Array.from(document.querySelectorAll(" : "document.querySelector(") +
    JSON.stringify(selector) + (all ? "))" : ")") + ", ..." + JSON.stringify(args) + ")");
  async function until(fn, options = {}, ...args) {
    const test = Function("args", "return (" + fn + ")(...args)");
    try {
      await tab.waitForFunction(test, args, {timeout:options.timeout ?? timeout});
    } catch (cause) {
      throw new Error("Timed out checking " + fn + " " + JSON.stringify(args), {cause});
    }
  }
  async function find(fn, options, ...args) {
    await until(fn, options, ...args);
    await tab.evaluate(() => document.querySelector("[data-qa-target]")?.removeAttribute("data-qa-target"));
    await tab.evaluate("(" + fn + ")(..." + JSON.stringify(args) + ").setAttribute('data-qa-target','')");
    return "[data-qa-target]";
  }
  return {
    click, tap, find, until, tapAt, touch,
    evaluate: (...args) => tab.evaluate(...args),
    one: (s, fn, ...args) => query(false,s,fn,...args),
    many: (s, fn, ...args) => query(true,s,fn,...args),
    exists: s => tab.evaluate(s => document.querySelector(s) ? true : null,s),
    keyboard: tab.keyboard, mouse: tab.mouse,
    focus: s => tab.focus(s), hover: s => tab.hover(s,{label:"悬停 游戏 控件"}),
    type: async (s,text) => { await tab.focus(s); await tab.keyboard.insertText(text); },
    screenshot: opts => tab.screenshot(opts),
    waitForSelector: (s,opts={}) => tab.waitForSelector(s,{state:opts.hidden ? "hidden" : "visible",timeout:opts.timeout ?? timeout}),
    setDefaultTimeout: ms => { timeout = ms; },
    setViewport: async ({width,height,deviceScaleFactor=1,isMobile=false,hasTouch=false}) => {
      await cdpCall("Emulation.setDeviceMetricsOverride",{width,height,mobile:isMobile,deviceScaleFactor});
      await cdpCall("Emulation.setTouchEmulationEnabled",{enabled:hasTouch});
    },
    emulateMediaFeatures: features => cdpCall("Emulation.setEmulatedMedia",{features}),
    emulateTimezone: timezoneId => cdpCall("Emulation.setTimezoneOverride",{timezoneId}),
    setCacheEnabled: enabled => cdpCall("Network.setCacheDisabled",{cacheDisabled:!enabled}),
    install: (...args) => hooks.push(args),
    goto: () => navigate(false), reload: () => navigate(true),
    close: () => cleanup(errors),
  };
}
