import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD_MODULE ?? "esbuild");
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const outfile = resolve(root, "demo/catoracle-demo-v0.1.html");

const built = await esbuild.build({
  entryPoints: [resolve(here, "offline-demo-entry.ts")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  write: false,
  legalComments: "none",
});
const script = built.outputFiles[0].text.replaceAll("</", "<\\/");
if (/https?:\/\//.test(script)) {
  throw new Error("offline bundle contains a URL");
}

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; font-src 'none'; form-action 'none'; base-uri 'none'">
  <title>喵玄子 CatOracle · demo v0.1 离线示例</title>
  <style>
    :root { color-scheme: dark; --night:#0c1230; --gold:#e8c27a; --paper:#f3e8cc; --ink:#2b1d10; --muted:#a8a9c4; --error:#ff8f7a; }
    * { box-sizing: border-box; }
    body { margin: 0; min-width: 320px; background: var(--night); color: #ece6d6; font: 16px/1.7 sans-serif; }
    h1, h2 { font-family: "Kaiti SC", "STKaiti", "KaiTi", serif; line-height: 1.3; }
    button, input, textarea { font: inherit; color: inherit; }
    button { cursor: pointer; }
    .top, footer { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; padding: 16px; border-bottom: 1px solid rgb(232 194 122 / 22%); }
    footer { border-bottom: 0; border-top: 1px solid rgb(232 194 122 / 22%); color: var(--muted); }
    .badge, .primary { background: var(--gold); color: #070b1d; border: 0; border-radius: 999px; font-weight: 700; }
    .badge { padding: 2px 8px; }
    nav { display: flex; gap: 6px; margin-left: auto; }
    nav button, .actions button { min-height: 40px; border-radius: 999px; border: 1px solid var(--gold); background: transparent; color: var(--gold); padding: 0 14px; }
    main { width: min(1080px, 100%); margin: 0 auto; padding: 28px 16px 64px; }
    textarea, input { width: 100%; background: rgb(7 11 29 / 55%); border: 1px solid rgb(232 194 122 / 22%); border-radius: 10px; padding: 12px; }
    textarea { min-height: 84px; }
    .examples, .actions, .altar, .strip { display: flex; flex-wrap: wrap; gap: 8px; }
    .examples button { border: 1px dashed rgb(232 194 122 / 35%); background: none; color: var(--muted); border-radius: 999px; padding: 4px 12px; }
    .primary { min-height: 48px; padding: 0 26px; }
    .hint, .kicker { color: var(--muted); }
    #ask-error { color: var(--error); }
    .altar article, .sheet, .history button, .empty { border: 1px solid rgb(232 194 122 / 22%); border-radius: 14px; padding: 16px; }
    .altar { display: grid; grid-template-columns: repeat(3, 1fr); }
    .sheet { background: var(--paper); color: var(--ink); display: grid; gap: 12px; }
    .seal { width: 72px; height: 72px; display: grid; place-items: center; background: #c8432f; color: #fff4e6; font-weight: 700; }
    blockquote { margin: 0; display: grid; }
    .strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); }
    .history { list-style: none; padding: 0; display: grid; gap: 10px; }
    .history button { width: 100%; text-align: left; background: rgb(19 27 66 / 55%); }
    .source { white-space: pre-wrap; font: 13px/1.6 sans-serif; }
    @media (max-width: 700px) { .altar { grid-template-columns: 1fr; } }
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
