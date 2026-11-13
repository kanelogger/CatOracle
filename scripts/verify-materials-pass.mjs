/**
 * Replays the v0.5 offline page in Chrome.
 * Desktop is ordinary motion. Phone is reduced motion. One round each.
 * Usage: DISPLAY=:99 node scripts/verify-materials-pass.mjs [html] [outDir]
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const require = createRequire("/tmp/node_modules/puppeteer-core/package.json");
const puppeteer = require("puppeteer-core");

const htmlPath = resolve(process.argv[2] ?? "demo/catoracle-demo-v0.5.html");
const outDir = resolve(process.argv[3] ?? join(tmpdir(), "catoracle-pass"));
mkdirSync(outDir, { recursive: true });
const url = pathToFileURL(htmlPath).href;
const report = { htmlPath, url, desktop: {}, phone: {}, untested: ["软键盘", "真实输入法"] };

const LOT_INDEX = { 上上: 0, 上: 3, 中: 2, 下: 1, 下下: 4 };

function fourHundred() {
  const marks = ["龘", "爨", "靐"];
  const sentence = "明日的事想问清楚，但不替这句话作判断。";
  let text = marks.join("");
  while ([...text].length < 397) text += sentence;
  text = [...text].slice(0, 397).join("") + marks.join("");
  if ([...text].length !== 400) throw new Error(`length ${[...text].length}`);
  return text;
}

async function launch(width, height) {
  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: false,
    userDataDir: join(tmpdir(), `catoracle-${width}-${Date.now()}`),
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--force-device-scale-factor=1",
      `--window-size=${width},${height}`,
      "--window-position=0,0",
      "--hide-scrollbars",
      "--disable-translate",
      "--disable-features=Translate,TranslateUI",
      "--lang=zh-CN",
    ],
    defaultViewport: { width, height, deviceScaleFactor: 1 },
  });
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  return { browser, page };
}

async function installDraw(page, level, reversed) {
  const lotIndex = LOT_INDEX[level];
  await page.evaluateOnNewDocument((index, flip) => {
    const sequence = [...Array(18).fill(0), index, 0, flip ? 1 : 0];
    let cursor = 0;
    crypto.getRandomValues = (array) => {
      array[0] = sequence[Math.min(cursor, sequence.length - 1)];
      cursor += 1;
      return array;
    };
  }, lotIndex, reversed);
}

async function settle(page) {
  await page.evaluate(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
    window.scrollTo(0, 0);
  });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const position = await page.evaluate(() => ({
    scrollY: window.scrollY,
    pageTop: window.visualViewport ? window.visualViewport.pageTop : 0,
    brand: document.querySelector(".brand")?.getBoundingClientRect().toJSON() ?? null,
  }));
  return position;
}

async function shot(page, name) {
  const position = await settle(page);
  const file = join(outDir, name);
  await page.screenshot({ path: file });
  const after = await page.evaluate(() => window.scrollY);
  return { file, position, scrollAfter: after };
}

function startRecording(file, width, height) {
  const child = spawn("ffmpeg", [
    "-y", "-f", "x11grab", "-video_size", `${width}x${height}`, "-r", "15",
    "-i", `${process.env.DISPLAY}.0`,
    "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "23", "-movflags", "+faststart",
    file,
  ], { stdio: "ignore" });
  return child;
}

async function stopRecording(child) {
  child.kill("SIGINT");
  await new Promise((resolve) => child.on("close", resolve));
}

async function readAsk(page) {
  return page.evaluate(() => {
    const question = document.querySelector("#question");
    const cast = document.querySelector(".cast");
    const style = question ? getComputedStyle(question) : null;
    const box = question?.getBoundingClientRect();
    const castBox = cast?.getBoundingClientRect();
    return {
      value: question?.value ?? "",
      length: [...(question?.value ?? "")].length,
      mode: question?.dataset.length ?? "short",
      fontSize: style?.fontSize ?? "",
      lineHeight: style?.lineHeight ?? "",
      width: box?.width ?? 0,
      parentWidth: question?.parentElement?.clientWidth ?? 0,
      scrollHeight: question?.scrollHeight ?? 0,
      clientHeight: question?.clientHeight ?? 0,
      castTop: castBox?.top ?? 0,
      castBottom: castBox?.bottom ?? 0,
      viewport: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      date: document.querySelector("#date")?.value ?? null,
      chips: [...document.querySelectorAll("[data-example]")].map((button) => button.textContent),
      images: [...document.images].map((img) => ({ w: img.naturalWidth, h: img.naturalHeight, ok: img.complete && img.naturalWidth > 0 })),
    };
  });
}

async function desktop() {
  const { browser, page } = await launch(1280, 800);
  const result = {};
  try {
    await installDraw(page, "中", true);
    await page.goto(url, { waitUntil: "load" });
    await page.waitForSelector("#question");
    result.home = await shot(page, "desktop-home.png");
    result.assets = await readAsk(page);
    result.chips = result.assets.chips;
    result.dateUntouched = result.assets.date === "";
    result.imagesLoaded = result.assets.images.every((img) => img.ok);
    result.shortLine = result.assets.width < result.assets.parentWidth - 80;

    await page.click(".cast");
    await page.waitForSelector("#ask-error");
    result.empty = await page.evaluate(() => ({
      text: document.querySelector("#ask-error")?.textContent ?? "",
      focus: document.activeElement?.id ?? "",
      invalid: document.querySelector("#question")?.getAttribute("aria-invalid"),
      described: document.querySelector("#question")?.getAttribute("aria-describedby"),
    }));

    const question = fourHundred();
    writeFileSync(join(outDir, "question-400.txt"), question);
    await page.focus("#question");
    const client = await page.createCDPSession();
    await client.send("Input.insertText", { text: question });
    await page.keyboard.type("补");
    result.afterEdit = await readAsk(page);
    await page.focus("#question");
    await page.screenshot({ path: join(outDir, "desktop-long-focus.png") });
    await page.keyboard.down("Control");
    await page.keyboard.press("KeyZ");
    await page.keyboard.up("Control");
    result.afterUndo = await readAsk(page);
    await page.focus("#question");
    await page.keyboard.down("Control");
    await page.keyboard.press("KeyA");
    await page.keyboard.up("Control");
    await client.send("Input.insertText", { text: "明日面试" });
    result.backToShort = await readAsk(page);
    await page.keyboard.down("Control");
    await page.keyboard.press("KeyA");
    await page.keyboard.up("Control");
    await client.send("Input.insertText", { text: "这是一句超过二十四个字的问题用来恢复长问编辑" });
    result.backToLong = await readAsk(page);
    await page.focus("#question");
    await page.keyboard.press("Tab");
    result.tab = await page.evaluate(() => {
      const active = document.activeElement;
      const style = active ? getComputedStyle(active) : null;
      return { tag: active?.tagName ?? "", className: active?.className ?? "", outline: style?.outlineStyle ?? "", text: active?.textContent ?? "" };
    });

    await page.setViewport({ width: 320, height: 700, deviceScaleFactor: 1 });
    result.narrow = await readAsk(page);
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });

    await page.evaluate(() => {
      const field = document.querySelector("#question");
      field.value = "短";
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new CompositionEvent("compositionstart"));
      field.value = "短的合成不该在结束前改成二十二像素的长问编辑框";
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    result.duringComposition = await readAsk(page);
    await page.evaluate(() => {
      const field = document.querySelector("#question");
      field.dispatchEvent(new CompositionEvent("compositionend"));
    });
    result.afterComposition = await readAsk(page);

    await page.evaluate(() => {
      const field = document.querySelector("#question");
      field.value = "明日面试";
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    result.ready = await readAsk(page);
    result.ask = await shot(page, "desktop-ask.png");

    const recording = startRecording(join(outDir, "desktop-normal.mp4"), 1280, 800);
    await page.click(".cast");
    await page.waitForSelector(".tube");
    await page.screenshot({ path: join(outDir, "desktop-ritual.png") });
    result.ritualLabel = await page.$eval("h1", (node) => ({ text: node.textContent, size: getComputedStyle(node).fontSize }));
    result.noStepList = await page.evaluate(() => !document.querySelector("ol.steps") && !document.body.textContent.includes("签筒待摇"));
    result.autoBorder = await page.$eval("#auto", (node) => getComputedStyle(node).borderBottomWidth);
    const seen = [];
    for (let step = 0; step < 8; step += 1) {
      const label = await page.$eval("#act", (node) => node.textContent);
      const focus = await page.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName ?? "");
      await page.click("#act");
      await page.click("#act");
      await page.waitForFunction((previous) => {
        const button = document.querySelector("#act");
        if (!button) return true;
        return button.textContent !== previous && button.getAttribute("aria-busy") !== "true";
      }, { timeout: 5000 }, label);
      const next = await page.evaluate(() => document.querySelector("#act")?.textContent ?? document.querySelector("#ritual-status")?.textContent ?? "");
      seen.push({ label, next, focus });
    }
    await page.waitForSelector("#reading-title");
    await new Promise((resolve) => setTimeout(resolve, 800));
    await stopRecording(recording);
    result.steps = seen;
    result.reading = await page.evaluate(() => ({
      seal: document.querySelector(".seal")?.textContent ?? "",
      title: document.querySelector("#reading-title")?.textContent ?? "",
      tarot: document.querySelector(".strip")?.textContent ?? "",
      poem: document.querySelector("blockquote")?.textContent?.slice(0, 24) ?? "",
    }));
    result.reading.position = await shot(page, "desktop-reading.png");
    result.gradeClip = join(outDir, "desktop-grade.png");
    await page.$(".sheet-head").then((node) => node.screenshot({ path: result.gradeClip }));

    await page.click("[data-go='history']");
    await page.waitForSelector("[data-open]");
    result.historyList = await page.$eval("[data-open] span", (node) => node.textContent);
    await page.reload({ waitUntil: "load" });
    await page.click("[data-go='history']");
    await page.waitForSelector("[data-open]");
    await page.click("[data-open]");
    await page.waitForSelector("#reading-title");
    result.reopened = await page.evaluate(() => ({
      seal: document.querySelector(".seal")?.textContent ?? "",
      title: document.querySelector("#reading-title")?.textContent ?? "",
    }));

    await page.evaluate(() => {
      localStorage.setItem = () => { throw new Error("storage blocked"); };
    });
    await page.click("[data-go='ask']");
    await page.waitForSelector("#question");
    await page.focus("#question");
    const again = await page.createCDPSession();
    await again.send("Input.insertText", { text: "保存失败这一问" });
    await page.click(".cast");
    await page.waitForSelector("#auto");
    await page.click("#auto");
    await page.waitForSelector("#reading-title", { timeout: 15000 });
    result.storage = await page.evaluate(() => ({
      warning: document.querySelector("[role='status']")?.textContent ?? "",
      title: document.querySelector("#reading-title")?.textContent ?? "",
      savedClaim: document.body.textContent.includes("已保存"),
    }));
    result.ritual = await shot(page, "desktop-after.png");
  } finally {
    await browser.close();
  }
  return result;
}

async function phone() {
  const { browser, page } = await launch(390, 844);
  const result = {};
  try {
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await installDraw(page, "下下", false);
    await page.goto(url, { waitUntil: "load" });
    await page.waitForSelector("#question");
    result.home = await shot(page, "phone-home.png");
    await page.focus("#question");
    const client = await page.createCDPSession();
    await client.send("Input.insertText", { text: "手机正位" });
    await shot(page, "phone-ask.png");
    const recording = startRecording(join(outDir, "phone-reduced.mp4"), 1280, 800);
    await page.click(".cast");
    await page.waitForSelector("#auto");
    await page.screenshot({ path: join(outDir, "phone-ritual.png") });
    result.motion = await page.evaluate(() => getComputedStyle(document.querySelector(".tube")).animationName);
    const log = [];
    await page.exposeFunction("passMark", (text) => log.push({ t: Date.now(), text }));
    await page.evaluate(() => {
      const look = () => {
        const button = document.querySelector("#act");
        const status = document.querySelector("#ritual-status");
        const title = document.querySelector("h1")?.textContent ?? "";
        window.passMark(`${title}|${button?.textContent ?? status?.textContent ?? ""}`);
        if (!document.querySelector("#reading-title")) requestAnimationFrame(look);
      };
      look();
    });
    const autoClicks = await page.evaluate(() => {
      const button = document.querySelector("#auto");
      button?.click();
      const still = document.querySelector("#auto");
      still?.click();
      return { first: Boolean(button), second: Boolean(still) };
    });
    result.autoClicks = autoClicks;
    await page.waitForSelector("#reading-title", { timeout: 10000 });
    await new Promise((resolve) => setTimeout(resolve, 900));
    await stopRecording(recording);
    result.log = log;
    result.reading = await page.evaluate(() => ({
      seal: document.querySelector(".seal")?.textContent ?? "",
      title: document.querySelector("#reading-title")?.textContent ?? "",
      body: document.querySelector(".strip")?.textContent ?? "",
    }));
    result.readingShot = await shot(page, "phone-reading.png");
  } finally {
    await browser.close();
  }
  return result;
}

const desktopResult = await desktop();
report.desktop = desktopResult;
const phoneResult = await phone();
report.phone = phoneResult;
writeFileSync(join(outDir, "verify.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  outDir,
  images: desktopResult.imagesLoaded,
  shortLine: desktopResult.shortLine,
  empty: desktopResult.empty,
  tab: desktopResult.tab,
  modes: {
    edit: desktopResult.afterEdit.mode,
    undo: desktopResult.afterUndo.mode,
    short: desktopResult.backToShort.mode,
    long: desktopResult.backToLong.mode,
    composing: desktopResult.duringComposition.mode,
    composed: desktopResult.afterComposition.mode,
  },
  narrow: desktopResult.narrow.scrollWidth,
  reading: desktopResult.reading,
  reopened: desktopResult.reopened,
  storage: desktopResult.storage,
  phone: phoneResult.reading,
  steps: desktopResult.steps,
  log: phoneResult.log?.length,
}, null, 2));
