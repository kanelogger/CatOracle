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
const fontCss = `@font-face{font-family:"LXGW WenKai";font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,${readFileSync(resolve(root, "public/fonts/lxgw-wenkai-subset.woff2")).toString("base64")}) format("woff2");}`;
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
    /* LXGW WenKai subset, SIL OFL 1.1. License: public/fonts/lxgw-wenkai-screen-OFL.txt */
    ${fontCss}
    :root { color-scheme: light; --paper:#f7f3ea; --ink:#241c16; --muted:#5a4e43; --line:#d5c7b4; --error:#8d3b2c; --ui: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", "WenQuanYi Micro Hei", sans-serif; --display: "LXGW WenKai", "Songti SC", "STSong", "Noto Serif CJK SC", serif; }
    * { box-sizing: border-box; }
    body { margin: 0; min-width: 320px; background: #efe6d6; color: var(--ink); font: 400 16px/1.65 var(--ui); }
    h1, h2, h3 { font-family: var(--ui); font-weight: 600; line-height: 1.35; margin: 0; }
    button, input, textarea { font: inherit; color: inherit; }
    button { cursor: pointer; }
    :focus-visible { outline: 2px solid #241c16; outline-offset: 3px; }
    .top, footer { display: flex; flex-wrap: wrap; gap: 10px 18px; align-items: center; padding: 14px 20px; border-bottom: 1px solid var(--line); }
    footer { border-bottom: 0; border-top: 1px solid var(--line); color: var(--muted); font-size: 13px; }
    .top strong { font-size: 1rem; font-weight: 600; }
    nav { display: flex; gap: 18px; margin-left: auto; }
    nav button { min-height: 44px; border: 0; border-bottom: 1px solid transparent; background: none; color: var(--muted); padding: 8px 2px; }
    main { width: min(960px, 100%); margin: 0 auto; padding: 28px 40px 64px; }
    .board { display: grid; grid-template-columns: 240px minmax(0, 1fr); column-gap: 48px; align-items: start; width: min(880px, 100%); }
    .figure { margin: 0; grid-row: 1 / span 2; }
    .figure img { display: block; width: 240px; height: auto; outline: 1px solid var(--line); outline-offset: 8px; }
    .ask-col { display: contents; }
    .ask-col h1 { font-family: var(--display); font-weight: 400; font-size: 56px; line-height: 1; margin: 4px 0 22px; }
    .when { position: relative; display: flex; align-items: center; gap: 12px; }
    .when label, .q-label { font-size: 16px; color: var(--ink); }
    .q-label { display: block; margin-top: 18px; }
    .when input[type="text"] { width: 8.5rem; min-width: 0; min-height: 44px; border: 0; border-bottom: 1px solid var(--ink); background: transparent; padding: 0 0 2px; font-size: 16px; }
    #pick-date { border: 1px solid var(--ink); background: transparent; min-height: 44px; padding: 0 12px; font-size: 16px; }
    .date-native { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
    textarea { width: 100%; min-height: 0; max-width: 100%; margin-top: 6px; resize: vertical; border: 0; border-bottom: 1px solid var(--ink); background: transparent; padding: 8px 0 10px; font-family: var(--ui); font-weight: 400; font-size: 22px; line-height: 1.5; overflow-wrap: anywhere; }
    textarea::placeholder { color: var(--muted); }
    #ask-error { color: var(--error); margin: 8px 0 0; }
    .index { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 18px; margin-top: 12px; }
    .index button { min-height: 44px; padding: 0; border: 0; background: none; text-align: left; font-size: 15px; }
    .index button span { margin-right: 6px; font-size: 12px; color: var(--muted); }
    .index .cast { margin-left: auto; min-height: 48px; min-width: 7.5rem; padding: 0 22px; border: 0; background: var(--ink); color: #f7f3ea; font-size: 16px; font-weight: 600; letter-spacing: .12em; text-align: center; }
    .primary { min-height: 48px; min-width: 7.5rem; padding: 0 18px; border: 0; background: var(--ink); color: #f7f3ea; font-weight: 600; letter-spacing: .08em; }
    .ritual { text-align: center; }
    .ritual h1 { font-family: var(--ui); font-weight: 600; font-size: clamp(1.35rem, 3vw, 1.8rem); max-width: 100%; overflow-wrap: anywhere; }
    .kicker, .hint { color: var(--muted); font-size: 13px; }
    ol.steps { display: flex; justify-content: center; gap: 22px; list-style: none; padding: 0; margin: 14px 0 8px; color: var(--muted); font-size: 14px; }
    ol.steps li { border-bottom: 1px solid transparent; padding-bottom: 2px; }
    ol.steps li[data-state="current"] { color: var(--ink); border-bottom-color: var(--ink); }
    ol.steps li[data-state="done"] { color: var(--ink); }
    .altar { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; margin: 18px 0; text-align: center; }
    .altar article { display: grid; justify-items: center; align-content: start; gap: 8px; }
    .altar h2 { font-size: 14px; letter-spacing: .06em; }
    .tube { transform-origin: 50% 90%; }
    .tube.live { animation: rattle .45s ease-in-out infinite; }
    .lotstick { display: grid; justify-items: center; width: 64px; padding: 14px 0; border: 1px solid var(--ink); background: var(--paper); writing-mode: vertical-rl; font-family: var(--display); }
    .lotstick em { color: #8d3b2c; font-style: normal; }
    .coins { display: flex; gap: 8px; justify-content: center; min-height: 44px; align-items: center; }
    .coins i { width: 40px; height: 40px; border: 1.5px solid var(--ink); border-radius: 50%; display: grid; place-items: center; font-style: normal; background: var(--paper); }
    .coins i[data-face="blank"] { color: transparent; }
    .coins i[data-face="tail"] { background: #efe6d6; }
    .coins.live i { animation: flip .35s linear infinite; }
    .hex { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column-reverse; gap: 6px; min-height: 72px; }
    .hex-line { position: relative; display: flex; gap: 8px; width: 92px; height: 8px; }
    .hex-line i { flex: 1; background: var(--ink); }
    .hex-line[data-yang="true"] i:last-of-type { display: none; }
    .hex-line[data-changing="true"] i { background: #8d3b2c; }
    .hex-line b { position: absolute; right: -16px; top: -6px; color: #8d3b2c; font-size: 12px; }
    .tarot { position: relative; width: 112px; height: 168px; perspective: 800px; }
    .tarot-back, .tarot-face { position: absolute; inset: 0; display: grid; place-items: center; align-content: center; gap: 6px; backface-visibility: hidden; border: 1.5px solid var(--ink); background: var(--paper); transition: transform .8s cubic-bezier(.16,1,.3,1); }
    .tarot-back { background: linear-gradient(var(--line), var(--line)) center / 1px 100% no-repeat, linear-gradient(var(--line), var(--line)) center / 100% 1px no-repeat, var(--paper); }
    .tarot-back i { width: 14px; height: 14px; border: 1.5px solid var(--ink); transform: rotate(45deg); }
    .tarot-face { transform: rotateY(180deg); font-family: var(--display); padding: 8px; }
    .tarot[data-flipping="true"] { animation: wobble .45s ease-in-out infinite; }
    .tarot[data-flipped="true"] .tarot-back { transform: rotateY(180deg); }
    .tarot[data-flipped="true"] .tarot-face { transform: rotateY(360deg); }
    .tarot[data-flipped="true"] .tarot-face[data-reversed="true"] { transform: rotateY(360deg) rotate(180deg); }
    .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; align-items: center; }
    .actions .primary { width: auto; min-width: 8rem; padding: 0 18px; }
    .actions button:not(.primary) { min-height: 44px; border: 0; border-bottom: 1px solid var(--ink); background: transparent; color: var(--ink); padding: 0 0 2px; }
    .reading { max-width: 40rem; }
    details.basis { margin-top: 22px; border-top: 1px solid var(--line); }
    details.basis summary { min-height: 44px; display: list-item; list-style: none; cursor: pointer; font-size: 15px; }
    details.basis summary::-webkit-details-marker { display: none; }
    details.basis summary::before { content: "▸"; display: inline-block; width: 1.2em; }
    details.basis[open] summary::before { content: "▾"; }
    details.basis summary:focus-visible { outline: 2px solid #241c16; outline-offset: 4px; }
    button[aria-disabled="true"] { cursor: progress; }
    .asked, .core { overflow-wrap: anywhere; max-width: 100%; }
    .sheet { display: grid; gap: 12px; }
    .sheet-head { display: flex; gap: 16px; align-items: center; }
    .sheet-head h1 { font-family: var(--display); font-weight: 400; font-size: 1.65rem; line-height: 1.3; }
    .advice p { font-family: var(--ui); font-weight: 400; font-size: 16px; line-height: 1.6; }
    blockquote { font-family: var(--display); font-weight: 400; }
    .asked, .status { color: var(--muted); font-size: 13px; line-height: 1.5; }
    .seal { width: 64px; height: 64px; display: grid; place-items: center; border-radius: 50%; background: #8d3b2c; color: #f7f3ea; flex: none; }
    .core { font-size: 13px; line-height: 1.55; max-width: 36em; color: var(--muted); }
    .advice h2, .basis > h2 { font-size: 13px; letter-spacing: .06em; color: #6f2e22; font-weight: 500; }
    blockquote { margin: 16px 0 10px; padding: 12px 0; border-top: 1px solid var(--ink); border-bottom: 1px solid var(--ink); display: grid; gap: 4px; font-size: 1.45rem; line-height: 1.75; }
    .basis article { padding: 12px 0; border-top: 1px solid var(--line); }
    .basis h3 { font-size: 1rem; display: grid; gap: 2px; }
    .basis h3 small { font-size: 12px; letter-spacing: .08em; color: #6f2e22; font-weight: 500; }
    .basis p { line-height: 1.7; }
    .strip { display: grid; }
    .strip div { display: grid; grid-template-columns: 4.5em 1fr; gap: 12px; padding: 8px 0; border-top: 1px solid var(--line); }
    .strip dt { color: var(--muted); }
    .history { list-style: none; padding: 0; margin: 0; }
    .history button, .empty { width: 100%; text-align: left; color: var(--ink); padding: 14px 0; border: 0; border-bottom: 1px solid var(--line); background: none; min-height: 44px; }
    @keyframes rattle { 50% { transform: rotate(8deg); } }
    @keyframes flip { to { transform: rotateY(360deg); } }
    @keyframes wobble { 50% { transform: translateY(-8px) rotate(-3deg); } }
    @media (max-width: 860px) { main { padding-inline: 16px; } .board { grid-template-columns: 72px minmax(0, 1fr); column-gap: 14px; width: 100%; } .figure { grid-row: 1; } .figure img { width: 72px; outline-offset: 4px; } .ask-col h1 { font-size: 32px; margin-bottom: 12px; } #ask-form { grid-column: 1 / -1; } textarea { font-size: 20px; } .index .cast { margin-left: 0; width: 100%; } .altar { grid-template-columns: 1fr; } }
    @media (max-width: 420px) { .when { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px 12px; align-items: center; } .when label { white-space: nowrap; } .when input[type="text"] { width: 100%; } #pick-date { grid-column: 1 / -1; width: 100%; white-space: nowrap; } }
    @media (max-width: 380px) { main, .top, footer { padding-inline: 16px; } nav { gap: 12px; } }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; } }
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
