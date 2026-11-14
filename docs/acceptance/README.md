# 验收说明

功能验收跑在提交 `561d258e6959dea84754aee513c66fc1b13b0b70`。本文件是之后的文档，不代表在文档提交上又跑过一遍功能验收，也不改已经批准的页面行为。

- PR：https://github.com/kanelogger/CatOracle/pull/3
- 批准基线：`24268b1ebc3b8f7cfb4ac4399768bfa2089a519a`（PR #2）
- 实际测试提交：`561d258e6959dea84754aee513c66fc1b13b0b70`
- 应用实现提交：`7f2b1d40381a2ce0311fee2eec4ede1320d7f6eb`。`561d258` 只改了验收脚本，应用源码与 `7f2b1d4` 相同。

没有公开预览，没有上线，没有合并。

## 批准稿和运行页

批准稿是用户确认的离线页，SHA256 `c48dd4d6ba9fea7ed14a18b13dd1d0af855c1251d033a443ad5365fd2ab22656`。生成它的源码 `scripts/offline-demo-entry.ts` 已在 `24268b1` 之后删除，如需重建见该提交。同一提交里的 `src/app/page.tsx` 和 `src/components/reading-view.tsx` 是另一套 Next 页面，不当作批准稿。

| 项 | 批准离线页 | 同一提交的旧 Next 页 | 当前运行页 |
| --- | --- | --- | --- |
| 复制 | 没有。解码后全文 0 次，也没有 `clipboard` | 有「复制」按钮 | 与批准离线页一致，没有这项 |
| 下载 | 没有。解码后 0 次 | 有「下载」按钮 | 与批准离线页一致，没有这项 |
| 分享图 | 没有。解码后「分享」、`toPng`、`html-to-image` 都是 0 次 | 有「分享图」按钮 | 与批准离线页一致，没有这项 |
| 请神 | 有。导航和说明页各一次。正文是不收集 API Key、不连接模型 | 另一套「请神：模型设置」表单 | 与批准离线页同文案。`settings-panel.tsx` 还在仓库里，页面没有挂上 |

空日期用北京时间当天。日期框里写下的文字按批准稿原样交给太阳星座计算，不把「明天」先换算成具体日期。没有结构化结果的模型原文只属于旧 Next 页；批准稿签文只渲染当次结构化结果。

## 可复现步骤

需要 Node.js 20.9 及以上。云端当时是 `v22.23.4`、Next.js `16.3.4`、Google Chrome `157.0.8103.50`。

```bash
git checkout 561d258e6959dea84754aee513c66fc1b13b0b70
npm ci
npm test
npm run typecheck
npx next build
npm run start -- --hostname 127.0.0.1 --port 3000
```

另一个终端：

```bash
GIT_SHA=561d258e6959dea84754aee513c66fc1b13b0b70 \
BASE_URL=http://127.0.0.1:3000 \
node scripts/verify-local-app.mjs
```

脚本用本机 Chrome 和 `puppeteer-core`。正逆位用 `tests/fixtures/fixed-draw-calls.json`，只在脚本里回答随机读数。

## 云端在 561d258 上的操作

下面是云端对当时生产进程的记录，不是协调人独立点击。

1. 在 `561d258` 的工作树上执行 `npx next build`。
2. 执行 `npm run start -- --hostname 127.0.0.1 --port 3000`。
3. `curl http://127.0.0.1:3000` 返回 `200`。
4. 再跑上面的验收脚本。JSON 里的 `commit` 是 `561d258e6959dea84754aee513c66fc1b13b0b70`。

结果：通过 57，失败 0。正常问卦请求的主机只有 `127.0.0.1:3000`。脚本结束后单独探测 `/api/oracle` 和 `/api/models/test`，都是 410，响应没有回显探针密钥。

当时看到的主要现象：

- 三个快捷问题，没有「黄仁勋」。快捷项不改已填日期。
- 空问和纯空格提示「先写下想问什么。」，焦点在问句。
- 1280 宽短问 83.2px，四字下划线 362px。400 字为 22px，框内可滚到末尾，撤销后仍是长问。
- 手动八步每次连点两下，次数只加一，焦点留在 `#act`。
- 固定场景是第 3 签、中、愚者逆位，以及第 5 签、下下、愚者正位。刷新后再打开，问句、日期、签诗和依据一致。
- 签文页没有「复制」「下载」「分享」。
- 「请神」写明不收集 API Key，页面没有密码框。
- 保存失败时当前签文仍在，文案是「浏览器未能保存签匣，这张签文仍可在本页阅读。」

## 截图

这些图来自上述 `561d258` 的那次运行。

![首页](screenshots/desktop-ask-1280.png)

![空问错误](screenshots/desktop-empty-error-1280.png)

![作法](screenshots/desktop-ritual-1280.png)

![签文，中签、愚者逆位](screenshots/desktop-reading-mid-reversed-1280.png)

![签匣](screenshots/desktop-history-1280.png)

![请神](screenshots/desktop-settings-1280.png)

![保存失败](screenshots/desktop-save-failure-1280.png)

![320 宽长问](screenshots/phone-long-question-320.png)

![390 宽下下签、愚者正位](screenshots/phone-reading-low-upright-390.png)

## 已知限制

- 真实输入法没有测。合成事件只说明合成过程中字号不变。
- 手机软键盘没有测。
- 精细动效品质没有单独确认。减少动效只核对了步骤顺序和签筒动画名是 `none`。
- 协调人没有独立点击确认。
- 没有公开预览地址。`http://127.0.0.1:3000` 只在本机执行 `npm run start` 时有效。
- 没有上线，也不是生产就绪。
