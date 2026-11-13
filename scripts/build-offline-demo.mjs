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
const fontCss = `@font-face{font-family:"LXGW WenKai";font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,${readFileSync(resolve(root, "public/fonts/lxgw-wenkai-subset.woff2")).toString("base64")}) format("woff2");}@font-face{font-family:"Noto Serif SC Poem";font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,${readFileSync(resolve(root, "public/fonts/noto-serif-sc-poem.woff2")).toString("base64")}) format("woff2");}`;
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
    :root { color-scheme: light; --paper:#f7f3ea; --ink:#241c16; --muted:#5a4e43; --line:#d5c7b4; --error:#8d3b2c; --ui: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", "WenQuanYi Micro Hei", sans-serif; --display: "LXGW WenKai", "Songti SC", "STSong", serif; --poem: "Noto Serif SC Poem", "Songti SC", "STSong", "Noto Serif CJK SC", serif; --type-label: 15px; --type-aux: 15px; --type-question: clamp(34px, 6.5vw, 84px); --type-poem: clamp(26px, 2.6vw, 34px); --type-advice: 18px; --type-title: 22px; --lead-display: 1.22; --lead-read: 1.8; }
    * { box-sizing: border-box; }
    body { margin: 0; min-width: 320px; background: #efe6d6; color: var(--ink); font: 400 16px/1.65 var(--ui); }
    h1, h2, h3 { font-family: var(--ui); font-weight: 500; line-height: 1.4; margin: 0; }
    button, input, textarea { font: inherit; color: inherit; }
    button { cursor: pointer; }
    p { margin: 0; }
    :focus-visible { outline: 2px solid #241c16; outline-offset: 3px; }
    .visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
    .top { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 40px 0; }
    .brand { margin: 0; font-family: var(--display); font-weight: 400; font-size: 20px; letter-spacing: .14em; line-height: 1; }
    nav { display: flex; gap: 18px; }
    nav button { min-height: 44px; border: 0; border-bottom: 1px solid transparent; background: none; color: var(--muted); padding: 8px 2px; font-size: 15px; }
    main { width: min(1080px, 100%); margin: 0 auto; padding: clamp(48px, 8vh, 88px) 40px 28px; }
    footer { padding: 8px 40px 28px; color: var(--muted); font-size: var(--type-aux); }
    footer p { width: min(1080px, 100%); margin: 0 auto; }
    .companion { display: flex; align-items: flex-end; gap: 14px; margin-top: 28px; }
    .companion img { width: 96px; height: auto; outline: 1px solid var(--line); outline-offset: 3px; }
    .companion summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; list-style: none; font-size: var(--type-aux); color: var(--muted); }
    .companion summary::-webkit-details-marker { display: none; }
    .companion summary::before { content: "▸"; width: 1.2em; }
    .companion details[open] summary::before { content: "▾"; }
    .companion p { margin: 0 0 8px 1.2em; font-size: var(--type-aux); line-height: 1.6; }
    .stage { width: 100%; padding-top: clamp(28px, 6vh, 64px); }
    .when { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin-bottom: 18px; }
    .when label, .q-label { font-size: var(--type-label); color: var(--muted); letter-spacing: .04em; }
    .q-label { display: block; margin: 0 0 6px; }
    .when input[type="text"] { width: 7rem; min-width: 0; min-height: 44px; border: 0; border-bottom: 1px solid var(--line); background: transparent; padding: 0 0 2px; font-size: 16px; }
    #pick-date { border: 0; background: transparent; min-height: 44px; padding: 0 2px; font-size: var(--type-label); color: var(--muted); }
    .date-native { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
    .ask-row { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; width: 100%; font-size: var(--type-question); }
    textarea { width: 100%; max-width: 100%; min-height: 1.4em; margin: 0; resize: none; overflow: hidden; border: 0; border-bottom: 1px solid var(--ink); background: transparent; padding: 0 0 .08em; font-family: var(--ui); font-weight: 400; font-size: 1em; line-height: var(--lead-display); overflow-wrap: break-word; line-break: strict; }
    textarea::placeholder { color: rgb(36 28 22 / 72%); opacity: 1; }
    textarea[data-length="long"] { font-size: 22px; line-height: 1.6; max-height: calc(22px * 1.6 * 7); padding-bottom: 8px; overflow-x: hidden; overflow-y: auto; transition: none !important; }
    #ask-error { color: var(--error); margin: 8px 0 0; font-size: var(--type-aux); }
    .index { display: flex; flex-wrap: wrap; align-items: center; gap: 0 22px; margin-top: 16px; max-width: 36em; }
    .index button { min-height: 44px; padding: 0; border: 0; background: none; text-align: left; font-size: var(--type-aux); color: var(--muted); }
    .index button span { margin-right: 8px; color: var(--muted); font-variant-numeric: tabular-nums; }
    .cast, .primary { justify-self: start; min-height: 52px; min-width: 7.25rem; padding: 0 22px; border: 0; background: var(--ink); color: #f7f3ea; font-size: 16px; font-weight: 500; letter-spacing: .12em; }
    .ritual { width: 100%; text-align: left; }
    .ritual h1 { font-family: var(--ui); font-weight: 500; font-size: var(--type-question); line-height: var(--lead-display); margin: 10px 0 12px; }
    .kicker { color: var(--muted); font-size: var(--type-label); letter-spacing: .06em; margin-bottom: 4px; }
    .hint, .caption, .revealed { color: var(--muted); font-size: var(--type-aux); line-height: 1.5; max-width: 36em; }
    .caption { margin-top: 8px; }
    .revealed { margin-top: 12px; overflow-wrap: anywhere; }
    .asked { color: var(--muted); font-size: var(--type-aux); line-height: 1.5; overflow-wrap: anywhere; max-width: 36em; }
    ol.steps { display: flex; gap: 18px; list-style: none; padding: 0; margin: 14px 0 0; color: var(--muted); font-size: var(--type-aux); flex-wrap: wrap; }
    ol.steps li { border-bottom: 1px solid transparent; padding-bottom: 2px; }
    ol.steps li[data-state="current"] { color: var(--ink); border-bottom-color: var(--ink); }
    ol.steps li[data-state="done"] { color: var(--ink); }
    .now { display: grid; justify-items: start; gap: 12px; margin-top: 8px; }
    .tube-body { transform-box: view-box; transform-origin: 64px 150px; }
    .tube-shadow { transform-box: fill-box; transform-origin: center; }
    .tube.live .tube-body { animation: rattle .86s linear forwards; }
    .tube.live .tube-shadow { animation: tube-shadow .86s linear forwards; }
    .lotstick { display: grid; justify-items: center; width: 64px; padding: 14px 0; border: 1px solid var(--ink); background: var(--paper); writing-mode: vertical-rl; font-family: var(--display); }
    .lotstick em { color: #8d3b2c; font-style: normal; }
    .coins { display: flex; gap: 12px; min-height: 56px; align-items: flex-end; perspective: 520px; }
    .coin { position: relative; width: 52px; height: 56px; }
    .coin-shadow { position: absolute; left: 0; bottom: -2px; width: 52px; height: 14px; pointer-events: none; }
    .coin-disc { position: absolute; left: 0; top: 0; display: block; transform-origin: 50% 50%; }
    .coin text { font-family: var(--poem); }
    .coin-mark-in { opacity: 0; }
    .coins.live .coin-disc { animation: toss .74s linear forwards; }
    .coins.live .coin-shadow { animation: toss-shadow .74s linear forwards; }
    .coins.live .coin-mark-out { animation: mark-out .74s linear forwards; }
    .coins.live .coin-mark-in { animation: mark-in .74s linear forwards; }
    .coins.live .coin:nth-child(2) .coin-disc, .coins.live .coin:nth-child(2) .coin-shadow, .coins.live .coin:nth-child(2) .coin-mark-out, .coins.live .coin:nth-child(2) .coin-mark-in { animation-duration: .8s; }
    .coins.live .coin:nth-child(3) .coin-disc, .coins.live .coin:nth-child(3) .coin-shadow, .coins.live .coin:nth-child(3) .coin-mark-out, .coins.live .coin:nth-child(3) .coin-mark-in { animation-duration: .68s; }
    .hex { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column-reverse; gap: 6px; min-height: 72px; }
    .hex-line { position: relative; display: flex; gap: 8px; width: 92px; height: 8px; }
    .hex-line i { flex: 1; background: #5c4636; border-radius: 1px; }
    .hex-line[data-yang="true"] i:last-of-type { display: none; }
    .hex-line[data-changing="true"] i { background: #8d3b2c; }
    .hex-line b { position: absolute; right: -16px; top: -6px; color: #8d3b2c; font-size: 12px; }
    .tarot { position: relative; width: 112px; height: 168px; perspective: 800px; }
    .tarot-shadow { position: absolute; left: 6%; width: 88%; bottom: -8px; height: 16px; pointer-events: none; }
    .tarot-back, .tarot-face { position: absolute; inset: 0; display: grid; place-items: center; align-content: center; gap: 6px; backface-visibility: hidden; border: 1px solid rgb(58 42 34 / 62%); background: #f6f1e6; transition: none; transform-origin: center; }
    .tarot-face { transform: rotateY(180deg); font-family: var(--poem); padding: 8px; color: #5c4636; border-width: 1.25px; border-color: #5c4636; }
    .tarot[data-flipping="true"] .tarot-back { animation: turn-back .9s linear forwards; }
    .tarot[data-flipping="true"] .tarot-face { animation: turn-face .9s linear forwards; }
    .tarot[data-flipping="true"] .tarot-face[data-reversed="true"] { animation-name: turn-face-rev; }
    .tarot[data-flipping="true"] .tarot-shadow { animation: card-shadow .9s linear forwards; }
    .tarot[data-flipped="true"] .tarot-back { transform: translateY(0) rotateY(180deg); }
    .tarot[data-flipped="true"] .tarot-face { transform: translateY(0) rotateY(360deg); }
    .tarot[data-flipped="true"] .tarot-face[data-reversed="true"] { transform: translateY(0) rotateY(360deg) rotate(180deg); }
    .actions { display: flex; flex-wrap: wrap; justify-content: flex-start; gap: 16px; align-items: center; margin-top: 18px; }
    .actions .primary { width: auto; min-width: 8rem; padding: 0 18px; }
    .actions button:not(.primary) { min-height: 44px; border: 0; background: transparent; color: var(--muted); padding: 0 2px; }
    #auto { border-bottom: 1px solid var(--ink); color: var(--ink); border-radius: 0; }
    .ritual .hint { display: block; margin-top: 14px; }
    .reading { width: 100%; max-width: none; }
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
    .sheet-head h1 { font-family: var(--ui); font-weight: 500; font-size: var(--type-title); line-height: 1.4; }
    .advice p { font-family: var(--ui); font-weight: 400; font-size: var(--type-advice); line-height: 1.7; max-width: 32em; }
    blockquote { font-family: var(--ui); font-weight: 400; }
    .seal { width: 64px; height: 64px; display: grid; place-items: center; border-radius: 50%; background: #8d3b2c; color: #f7f3ea; flex: none; font-family: var(--poem); }
    .core { font-size: var(--type-aux); line-height: 1.65; max-width: 34em; color: var(--muted); }
    .advice h2, .basis > h2 { font-size: var(--type-aux); letter-spacing: .04em; color: #6f2e22; font-weight: 500; }
    blockquote { margin: 22px 0 10px; padding: 16px 0 14px; border-top: 1px solid #5c4636; border-bottom: 1px solid #5c4636; display: grid; gap: .28em; font-family: var(--poem); font-size: var(--type-poem); line-height: 1.85; letter-spacing: .06em; max-width: 12em; }
    .basis article { padding: 12px 0; border-top: 1px solid var(--line); }
    .basis h3 { font-size: 1rem; display: grid; gap: 2px; }
    .basis h3 small { font-size: var(--type-aux); letter-spacing: .04em; color: #6f2e22; font-weight: 500; }
    .basis p { line-height: 1.7; }
    .strip { display: grid; }
    .strip div { display: grid; grid-template-columns: 4.5em 1fr; gap: 12px; padding: 8px 0; border-top: 1px solid var(--line); }
    .strip dt { color: var(--muted); }
    .history { list-style: none; padding: 0; margin: 0; }
    .history button, .empty { width: 100%; text-align: left; color: var(--ink); padding: 14px 0; border: 0; border-bottom: 1px solid var(--line); background: none; min-height: 44px; }
    .history strong { font-weight: 500; font-size: 16px; line-height: 1.5; overflow-wrap: anywhere; }
    .history span { color: var(--muted); font-size: var(--type-aux); }
    @keyframes rattle { 0% { transform: rotate(0deg); } 14% { transform: rotate(-1.4deg); } 32% { transform: rotate(-4.2deg); } 50% { transform: rotate(2.6deg); } 68% { transform: rotate(-1.2deg); } 84% { transform: rotate(.35deg); } 100% { transform: rotate(0deg); } }
    @keyframes tube-shadow { 0%, 100% { transform: translateX(0) scaleX(1); } 32% { transform: translateX(-3px) scaleX(1.05); } 50% { transform: translateX(2px) scaleX(.96); } 68% { transform: translateX(-1px) scaleX(1.01); } }
    @keyframes toss { 0% { transform: translateY(0) rotateX(0deg); } 12% { transform: translateY(-2px) rotateX(16deg); } 46% { transform: translateY(-13px) rotateX(188deg); } 72% { transform: translateY(-4px) rotateX(318deg); } 88% { transform: translateY(-1px) rotateX(348deg); } 100% { transform: translateY(0) rotateX(360deg); } }
    @keyframes toss-shadow { 0%, 100% { transform: scaleX(1); opacity: 1; } 46% { transform: scaleX(.7); opacity: .42; } 72% { transform: scaleX(.86); opacity: .72; } }
    @keyframes mark-out { 0%, 10% { opacity: 1; } 28%, 100% { opacity: 0; } }
    @keyframes mark-in { 0%, 56% { opacity: 0; } 80%, 100% { opacity: 1; } }
    @keyframes turn-back { 0% { transform: translateY(0) rotateY(0deg); } 16% { transform: translateY(-3px) rotateY(18deg); } 48% { transform: translateY(-8px) rotateY(92deg); } 76% { transform: translateY(-2px) rotateY(158deg); } 100% { transform: translateY(0) rotateY(180deg); } }
    @keyframes turn-face { 0% { transform: translateY(0) rotateY(180deg); } 16% { transform: translateY(-3px) rotateY(198deg); } 48% { transform: translateY(-8px) rotateY(272deg); } 76% { transform: translateY(-2px) rotateY(338deg); } 100% { transform: translateY(0) rotateY(360deg); } }
    @keyframes turn-face-rev { 0% { transform: translateY(0) rotateY(180deg) rotate(180deg); } 16% { transform: translateY(-3px) rotateY(198deg) rotate(180deg); } 48% { transform: translateY(-8px) rotateY(272deg) rotate(180deg); } 76% { transform: translateY(-2px) rotateY(338deg) rotate(180deg); } 100% { transform: translateY(0) rotateY(360deg) rotate(180deg); } }
    @keyframes card-shadow { 0%, 100% { transform: scaleX(1); opacity: 1; } 48% { transform: scaleX(.62); opacity: .4; } 76% { transform: scaleX(.88); opacity: .75; } }
    @media (max-width: 720px) { :root { --type-question: clamp(36px, 9.2vw, 40px); } main, .top, footer { padding-inline: 16px; } .stage { padding-top: 12px; } textarea { width: 100%; } .cast, .actions .primary { width: 100%; } }
    @media (max-width: 380px) { nav { gap: 12px; } }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; } .tube.live .tube-body, .tube.live .tube-shadow, .coins.live .coin-disc, .coins.live .coin-shadow, .tarot[data-flipping="true"] .tarot-back, .tarot[data-flipping="true"] .tarot-face, .tarot[data-flipping="true"] .tarot-shadow { animation: none !important; } .coins.live .coin-mark-out { animation: none !important; opacity: 0 !important; } .coins.live .coin-mark-in { animation: none !important; opacity: 1 !important; } }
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
