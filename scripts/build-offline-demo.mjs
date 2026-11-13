import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD_MODULE ?? "esbuild");
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const outfile = resolve(root, "demo/catoracle-demo-v0.4.html");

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
const withoutEmbeddedImages = script.replace(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/g, "");
if (/https?:\/\//.test(withoutEmbeddedImages)) {
  throw new Error("offline bundle contains a URL");
}

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; font-src 'none'; form-action 'none'; base-uri 'none'">
  <title>喵玄子 CatOracle · demo v0.4 离线示例</title>
  <style>
    :root { color-scheme: light; --paper:#f4efe6; --card:#fffdf8; --ink:#2f261c; --muted:#5c5146; --line:#e0d4c2; --gold:#7a5b2e; --error:#8f2f22; }
    * { box-sizing: border-box; }
    body { margin: 0; min-width: 320px; background: var(--paper); color: var(--ink); font: 16px/1.75 "Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", serif; }
    h1, h2 { font-weight: 700; line-height: 1.3; margin: 0; }
    .ask-body h1 { font-size: clamp(1.8rem, 3.6vw, 2.6rem); letter-spacing: .02em; }
    button, input, textarea { font: inherit; color: inherit; }
    button { cursor: pointer; }
    .top, footer { display: flex; flex-wrap: wrap; gap: 10px 18px; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--line); }
    footer { border-bottom: 0; border-top: 1px solid var(--line); color: var(--muted); }
    .badge { border: 1px solid var(--line); border-radius: 999px; padding: 2px 8px; font-size: .75rem; font-weight: 700; }
    nav { display: flex; gap: 18px; margin-left: auto; }
    nav button { border: 0; border-bottom: 1px solid transparent; background: none; color: var(--muted); padding: 8px 2px; }
    .primary { min-height: 48px; padding: 0 26px; border: 0; border-radius: 8px; background: #3d3228; color: #f7f3eb; font-weight: 600; box-shadow: 0 8px 20px rgb(61 50 40 / 12%); }
    .ask .primary { min-width: 160px; font-size: 1.1rem; letter-spacing: .3em; }
    .actions button:not(.primary) { min-height: 44px; border: 1px solid var(--gold); background: var(--card); color: var(--ink); border-radius: 8px; padding: 0 14px; }
    main { width: min(1080px, 100%); margin: 0 auto; padding: clamp(24px, 4vw, 48px) 18px 64px; }
    .ask { display: grid; grid-template-columns: minmax(140px, 180px) 1fr; gap: clamp(20px, 4vw, 48px); align-items: start; }
    .portrait { width: 100%; margin: 0; padding: 12px 12px 14px; background: var(--card); border: 1px solid var(--line); border-radius: 8px; box-shadow: 0 12px 32px rgb(61 50 40 / 8%); }
    .portrait img { display: block; width: 100%; height: auto; object-fit: contain; }
    .portrait figcaption, .hint, .kicker, footer { color: var(--muted); }
    .portrait figcaption { margin-top: 8px; text-align: center; font-size: .8rem; }
    textarea, input { width: 100%; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 12px 14px; }
    textarea { min-height: 84px; font-size: 1.1rem; resize: vertical; }
    label { font-size: .9rem; }
    .examples, .actions, .altar, .strip { display: flex; flex-wrap: wrap; gap: 8px; }
    .examples button { min-height: 40px; border: 1px solid var(--line); background: var(--card); color: var(--ink); border-radius: 999px; padding: 8px 12px; font-size: .85rem; }
    .actions { margin-top: 12px; }
    #ask-error { color: var(--error); }
    .altar article, .sheet, .history button, .empty { border: 1px solid var(--line); border-radius: 8px; padding: 16px; background: var(--card); box-shadow: 0 8px 24px rgb(61 50 40 / 6%); }
    .altar { display: grid; grid-template-columns: repeat(3, 1fr); }
    .sheet { color: var(--ink); display: grid; gap: 12px; }
    .seal { width: 72px; height: 72px; display: grid; place-items: center; background: #8e3a2a; color: #fff8f2; font-weight: 700; border-radius: 8px; }
    blockquote { margin: 0; display: grid; }
    .strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); }
    .history { list-style: none; padding: 0; display: grid; gap: 10px; }
    .history button { width: 100%; text-align: left; color: var(--ink); }
    .source { white-space: pre-wrap; font: 13px/1.6 serif; color: var(--muted); }
    @media (max-width: 860px) { .ask { grid-template-columns: 1fr; } .portrait { width: min(88px, 24vw); margin: 0 auto 8px; padding: 6px; } .altar { grid-template-columns: 1fr; } }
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
