import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD_MODULE ?? "esbuild");
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const outfile = resolve(root, "demo/catoracle-demo-v0.5.html");

const built = await esbuild.build({
  entryPoints: [resolve(here, "offline-demo-entry.ts")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  write: false,
  legalComments: "none",
  loader: { ".jpg": "dataurl" },
});
const script = built.outputFiles[0].text.replaceAll("</", "<\\/");
const fontDir = resolve(root, "node_modules/lxgw-wenkai-screen-webfont");
const fontCss = readFileSync(resolve(fontDir, "lxgwwenkaiscreen.css"), "utf8").replace(
  /url\('\.\/files\/([^']+)'\)/g,
  (_, file) => `url(data:font/woff2;base64,${readFileSync(resolve(fontDir, "files", file)).toString("base64")})`,
);
const withoutEmbeddedImages = script.replace(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/g, "");
if (/https?:\/\//.test(withoutEmbeddedImages)) {
  throw new Error("offline bundle contains a URL");
}

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; font-src data:; form-action 'none'; base-uri 'none'">
  <title>喵玄子 CatOracle · demo v0.5 离线示例</title>
  <style>
    /* LXGW WenKai Screen, SIL Open Font License 1.1. License text: public/fonts/lxgw-wenkai-screen-OFL.txt */
    ${fontCss}
    :root { color-scheme: light; --paper:#f7f3ea; --paper-deep:#efe6d6; --card:#fffdf8; --ink:#241c16; --muted:#5a4e43; --line:#d5c7b4; --gold:#6d5738; --error:#8d3b2c; --sans: "LXGW WenKai Screen", "Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", serif; }
    * { box-sizing: border-box; }
    body { margin: 0; min-width: 320px; background: #efe6d6; color: var(--ink); font: 400 18px/1.85 var(--sans); }
    h1, h2 { font-weight: 400; line-height: 1.35; margin: 0; }
    .ask-body h1 { font-size: clamp(1.8rem, 3.6vw, 2.6rem); letter-spacing: .02em; }
    button, input, textarea { font: inherit; color: inherit; }
    button { cursor: pointer; }
    :focus-visible { outline: 2px solid #241c16; outline-offset: 3px; }
    .top strong { font-size: 1.15rem; letter-spacing: .08em; font-weight: 400; }
    nav button { min-height: 44px; }
    .top, footer { display: flex; flex-wrap: wrap; gap: 10px 18px; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--line); }
    footer { border-bottom: 0; border-top: 1px solid var(--line); color: var(--muted); }
    .badge { border: 0; background: none; padding: 0; font-size: .8rem; color: var(--muted); }
    nav { display: flex; gap: 18px; margin-left: auto; }
    nav button { border: 0; border-bottom: 1px solid transparent; background: none; color: var(--muted); padding: 8px 2px; }
    .primary { min-height: 48px; padding: 0 22px; border: 0; border-radius: 2px; background: #241c16; color: #f7f3ea; font-weight: 400; box-shadow: none; }
    .ask .primary { min-width: 7.5rem; font-size: 1rem; letter-spacing: 0.08em; }
    .actions button:not(.primary) { min-height: 44px; border: 0; border-bottom: 1px solid var(--ink); background: transparent; color: var(--ink); border-radius: 0; padding: 0 0 4px; }
    main { width: min(980px, 100%); margin: 0 auto; padding: clamp(28px, 5vw, 64px) 28px 72px; }
    .ask { display: grid; grid-template-columns: minmax(0, 200px) minmax(0, 1fr); gap: 56px; align-items: start; width: 100%; }
    .ask-body, #ask-form, .date-line, .examples, .actions { min-width: 0; max-width: 100%; }
    .ask-body h1 { font-size: clamp(1.8rem, 3.6vw, 2.6rem); letter-spacing: 0.02em; margin-bottom: 18px; }
    .portrait { width: 100%; margin: 8px 0 0; padding: 0; background: transparent; border: 0; border-radius: 0; box-shadow: none; }
    .portrait img { display: block; width: 100%; height: auto; object-fit: contain; outline: 1px solid var(--line); outline-offset: 8px; }
    .portrait figcaption, .hint, .kicker, footer { color: var(--muted); }
    .portrait figcaption { margin-top: 8px; text-align: center; font-size: .8rem; }
    textarea, input { width: 100%; background: transparent; border: 0; border-bottom: 1px solid var(--ink); border-radius: 0; padding: 8px 0 12px; }
    textarea { min-height: 96px; font-size: 1.2rem; line-height: 1.7; resize: vertical; }
    label { font-size: .95rem; }
    label span { color: var(--muted); font-size: .85rem; margin-left: 6px; }
    .date-line { position: relative; display: flex; align-items: baseline; gap: 18px; }
    .date-line input[type="text"] { flex: 1; min-width: 0; width: auto; }
    #pick-date { flex: none; white-space: nowrap; border: 0; border-bottom: 1px solid var(--ink); background: none; min-height: 44px; padding: 0 0 4px; border-radius: 0; }
    .date-native { position: absolute; width: 1px; height: 1px; overflow: hidden; opacity: 0; pointer-events: none; }
    .ritual { text-align: center; }
    .ritual h1 { font-size: clamp(1.5rem, 3vw, 2.15rem); }
    .ritual .actions { justify-content: center; }
    .reading { max-width: 640px; margin: 0 auto; }
    .examples, .actions, .altar, .strip { display: flex; flex-wrap: wrap; gap: 8px 20px; }
    .examples button { min-height: 44px; border: 0; background: none; color: var(--ink); border-radius: 0; padding: 8px 0; font-size: .95rem; text-decoration: underline; text-underline-offset: 5px; }
    .actions { margin-top: 8px; }
    #ask-error { color: var(--error); }
    .altar article, .history button, .empty { border: 0; border-radius: 0; padding: 0; background: transparent; box-shadow: none; }
    .altar { display: grid; grid-template-columns: repeat(3, 1fr); gap: 36px; align-items: start; text-align: center; }
    .altar article { display: grid; grid-template-rows: auto 176px auto; justify-items: center; align-items: end; gap: 8px; }
    .altar h2 { font-size: 1rem; letter-spacing: .08em; }
    .tube { transform-origin: 50% 90%; }
    .tube.live { animation: rattle .7s ease-in-out infinite; }
    .lotstick { display: grid; justify-items: center; width: 64px; padding: 16px 0; background: var(--paper); color: var(--ink); border: 1px solid var(--ink); writing-mode: vertical-rl; }
    .lotstick em { color: #8d3b2c; font-style: normal; font-weight: 700; }
    .coins { display: flex; gap: 10px; min-height: 44px; align-items: center; justify-content: center; }
    .coins i { width: 44px; height: 44px; border: 1.5px solid var(--ink); border-radius: 50%; background: var(--paper); display: grid; place-items: center; font-style: normal; }
    .coins i[data-face="blank"] { color: transparent; }
    .coins i[data-face="tail"] { background: var(--paper-deep); }
    .coins.live i { animation: flip .3s linear infinite; }
    .card { width: 112px; height: 168px; border: 1.5px solid var(--ink); display: grid; place-items: center; align-content: center; gap: 6px; background:
      linear-gradient(var(--line), var(--line)) center / 1px 100% no-repeat,
      linear-gradient(var(--line), var(--line)) center / 100% 1px no-repeat,
      var(--paper); }
    .card i { width: 16px; height: 16px; border: 1.5px solid var(--ink); transform: rotate(45deg); background: var(--paper); }
    .card.face { background: var(--paper); }
    .card b { font-size: 1.05rem; }
    ol.steps { display: flex; justify-content: center; gap: 28px; list-style: none; padding: 0; margin: 18px 0 8px; color: var(--muted); }
    ol.steps li { border-bottom: 1px solid transparent; padding-bottom: 2px; }
    ol.steps li[data-state="current"] { color: var(--ink); border-bottom-color: var(--ink); }
    ol.steps li[data-state="done"] { color: var(--ink); }
    .sheet section { padding: 16px 0; border-top: 1px solid var(--line); }
    .sheet section h2 { font-size: 1.05rem; margin-bottom: 6px; }
    .sheet { color: var(--ink); display: grid; gap: 14px; background: transparent; border: 0; box-shadow: none; padding: 8px 0 0; max-width: 640px; }
    .seal { width: 64px; height: 64px; display: grid; place-items: center; background: #8e3a2a; color: #fff8f2; font-weight: 400; border-radius: 50%; letter-spacing: .04em; }
    blockquote { margin: 18px 0; padding: 14px 0; display: grid; gap: 4px; font-size: 1.15rem; border-top: 1px solid var(--ink); border-bottom: 1px solid var(--ink); }
    .strip { display: grid; gap: 0; margin-top: 8px; }
    .strip div { display: grid; grid-template-columns: 4.5em 1fr; gap: 12px; padding: 8px 0; border-top: 1px solid var(--line); }
    .strip dt { color: var(--muted); }
    @keyframes rattle { 50% { transform: rotate(7deg); } }
    @keyframes flip { to { transform: rotateY(360deg) translateY(-6px); } }
    .history { list-style: none; padding: 0; display: grid; gap: 0; }
    .history button, .empty { width: 100%; text-align: left; color: var(--ink); padding: 16px 0; border-bottom: 1px solid var(--line); min-height: 44px; }
    .source { white-space: pre-wrap; font: 13px/1.6 serif; color: var(--muted); }
    @media (max-width: 860px) { .ask { grid-template-columns: minmax(0, 1fr); gap: 18px; } .portrait { width: min(88px, 24vw); margin: 0 auto; } .portrait img { outline-offset: 4px; } .altar { grid-template-columns: 1fr; } .altar article { grid-template-rows: auto auto auto; } }
    @media (max-width: 380px) { main { padding-inline: 16px; } nav { gap: 12px; } ol.steps { gap: 12px; font-size: .9rem; } }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; } }
  </style>
</head>
<body>
  <div id="app"></div>
  <script>${script}</script>
</body>
</html>
`;
writeFileSync(outfile, html);
console.log(`wrote ${outfile} (${html.length} bytes)`);
