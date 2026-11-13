import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD_MODULE ?? "esbuild");
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const outfile = resolve(root, "demo/catoracle-demo-v0.3.html");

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
  <title>喵玄子 CatOracle · demo v0.3 离线示例</title>
  <style>
    :root { color-scheme: light; --paper:#f4efe6; --card:#fffdf8; --ink:#2f261c; --muted:#5c5146; --line:#e0d4c2; --gold:#7a5b2e; --error:#8f2f22; }
    * { box-sizing: border-box; }
    body { margin: 0; min-width: 320px; background: var(--paper); color: var(--ink); font: 16px/1.75 "Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", serif; }
    h1, h2 { font-weight: 700; line-height: 1.35; }
    button, input, textarea { font: inherit; color: inherit; }
    button { cursor: pointer; min-height: 44px; }
    .top, footer { display: flex; flex-wrap: wrap; gap: 10px 18px; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--line); }
    footer { border-bottom: 0; border-top: 1px solid var(--line); color: var(--muted); }
    .badge { border: 1px solid var(--line); border-radius: 999px; padding: 2px 8px; font-size: .75rem; font-weight: 700; }
    nav { display: flex; gap: 18px; margin-left: auto; }
    nav button { border: 0; border-bottom: 1px solid transparent; background: none; color: var(--muted); padding: 8px 2px; }
    .primary { min-height: 48px; padding: 0 22px; border: 0; border-radius: 8px; background: #3d3228; color: #f7f3eb; font-weight: 700; }
    .actions button:not(.primary) { border: 1px solid var(--gold); background: var(--card); color: var(--ink); border-radius: 8px; padding: 0 14px; }
    main { width: min(880px, 100%); margin: 0 auto; padding: 32px 18px 72px; }
    .portrait { width: min(280px, 78vw); margin: 0 auto 28px; padding: 12px; background: var(--card); border: 1px solid var(--line); border-radius: 8px; box-shadow: 0 12px 32px rgb(61 50 40 / 8%); }
    .portrait img { display: block; width: 100%; height: auto; object-fit: contain; }
    .portrait figcaption, .hint, .kicker, footer { color: var(--muted); }
    .portrait figcaption { margin-top: 8px; text-align: center; font-size: .8rem; }
    textarea, input { width: 100%; background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 12px; }
    textarea { min-height: 84px; }
    .examples, .actions, .altar, .strip { display: flex; flex-wrap: wrap; gap: 8px; }
    .examples button { border: 1px solid var(--line); background: var(--card); color: var(--ink); border-radius: 999px; padding: 8px 12px; }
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
    @media (max-width: 700px) { .altar { grid-template-columns: 1fr; } .portrait { width: min(132px, 34vw); } .portrait figcaption { display: none; } }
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
