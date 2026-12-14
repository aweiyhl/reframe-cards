# reframe-cards

> 把脑子里那团想法拆成五格，写下来，七天后再看。

[![verify](https://github.com/aweiyhl/reframe-cards/actions/workflows/verify.yml/badge.svg)](https://github.com/aweiyhl/reframe-cards/actions/workflows/verify.yml)

MIT · 零网络请求 · 无账号 · 纯静态页 · 记录只存在你自己的设备上

[English](./README.en.md)

---

## ⚠️ 不提供诊断、评估、疗愈建议

本项目是一个自我记录工具。

**它不提供心理诊断，不提供评估或评分，不提供疗愈建议，不做危机评估，也不判断你是否存在任何心理问题。**

如果你正处于危机之中，或者有伤害自己的念头，请立刻联系专业机构，不要使用本工具：

- **全国心理援助热线：12356**（24 小时）
- **北京心理危机研究与干预中心：010-82951332**
- **紧急情况：120**，或前往就近医院急诊

完整说明见 [DISCLAIMER.md](./DISCLAIMER.md)。

---

## 30 秒上手

### 方式一：下载 zip，解压，双击（最省事，不需要装任何东西）

1. 点右上角绿色 `Code` 按钮 → `Download ZIP`
2. 解压，得到一个文件夹
3. 找到文件夹里的 **`reframe-cards.html`**，双击打开
4. 按五格写一张，保存。七天后打开「清单」，点最上面那张卡

这个文件是单文件版，全部代码都打包在里面，打开时不会联网，也不会下载任何东西。

记录存在这台电脑的浏览器里（IndexedDB）。想取走时，打开「数据」页导出成 Markdown 或 JSON。

用 **Chrome 或 Edge** 打开。Firefox 和 Safari 也能用，但导出行为略有差别。

### 方式二：直接打开在线演示

[演示地址](https://aweiyhl.github.io/reframe-cards/)

演示地址多一层能力：在桌面版 Chrome / Edge 上，你可以点「选择一个文件夹」，每张卡会直接存成磁盘上的 `.md` 文件，Obsidian、Typora 都能打开。

### 方式三：从源码运行（开发者）

```bash
npm ci
npm run dev                       # 开发模式
npm run build:single              # 构建，并生成单文件 reframe-cards.html
npm run serve                     # 起本地静态服务，打开 http://localhost:5178
npm run verify                    # 零网络检查 + 数据往返检查
```

`npm run serve` 只读 `dist/`，不发任何外部请求。

### 各方式对照

| 方式 | 要装东西 | 记录存在哪 | 能不能直接得到 .md 文件 |
|---|---|---|---|
| 双击 `reframe-cards.html` | 不用 | 浏览器本地数据库 | 不能，用「数据」页导出 |
| 在线演示（桌面 Chromium） | 不用 | 你选的文件夹 | 能，一张卡一个 `.md` |
| 在线演示（手机 / 其他浏览器） | 不用 | 浏览器私有存储 | 不能，用「数据」页导出 |
| 源码运行 | Node | 同在线演示，取决于浏览器 | 同在线演示 |

**不要双击 `dist/index.html`。** 那是构建中间产物，用 `file://` 打开时浏览器会以 CORS 拦截模块脚本和样式表，页面会是空白。要双击就双击根目录的 `reframe-cards.html`。

---

## 它解决什么

四个具体场景，一次固定的五格，七天后的并排对照。

| 你遇到的情况 | 现在你怎么应付 | 应付完之后缺什么 |
|---|---|---|
| 考砸了 | 备忘录写两句、找人吐槽 | 想法没被拆开，只剩一团情绪 |
| 被当众评价 | 刷短视频压下去 | 当时到底在想什么，事后说不清 |
| 社交后反复回想 | 问 AI、问朋友 | 倾诉完不沉淀，下次重新来一遍 |
| 夜里反复想同一件事 | 躺着想 | 一周后再看，没有任何可对照的东西 |

这个工具只补一个缺口：**把当时的想法留在原地，七天后再放一份今天的在旁边。**

它不解释你为什么焦虑，不告诉你怎么做，不给分。

---

## 五格是什么

顺序固定，不可拖拽，不可自定义。这是产品唯一的结构主张。

| 编号 | 格子 | 写什么 |
|---|---|---|
| 01 | 情境 | 发生了什么。时间、地点、在场的人 |
| 02 | 自动想法 | 那一瞬间冒出来的第一句话，不修饰 |
| 03 | 支持证据 | 有哪些事实站在这个想法一边 |
| 04 | 反对证据 | 有哪些事实和它不完全一致 |
| 05 | 替代想法 | 看完两边证据后你更愿意相信的那句话 |

七天后回看时，左边是当时写的，右边是今天的你补的两栏：**替代想法 · 现在** 和 **补充**。

---

## 截图

<!-- 截图位 1：写卡页 -->
![写卡页](docs/screenshots/write.png)

<!-- 截图位 2：保存后的 .md 文件 -->
![生成的文件](docs/screenshots/file.png)

<!-- 截图位 3：清单页，到期状态 -->
![清单](docs/screenshots/due.png)

<!-- 截图位 4：并排回看 -->
![回看](docs/screenshots/review.png)

截图要求见 [docs/screenshots/README.md](./docs/screenshots/README.md)。

---

## 离线是可验证的

「核心仓库零网络请求」不是一句承诺，是 CI 会拦住的东西。

```
npm run check:offline
```

这个脚本做四件事：

1. **依赖白名单**：`deps-allowlist.json` 里没有的依赖，出现即失败。还会额外拦截 axios、firebase、各种埋点 SDK
2. **源码扫描**：`src/` 与 `index.html` 里不允许出现 `fetch(`、`XMLHttpRequest`、`WebSocket`、`EventSource`、`sendBeacon`、`serviceWorker.register`
3. **产物扫描**：`dist/` 里不允许出现会真的发起请求的外部地址
4. **外部资源扫描**：不允许外部 script、link、img、iframe，且必须带 `referrer: no-referrer`

产物扫描有一条豁免，写在这里以免被当成作弊：React 生产构建会把错误说明换成 `react.dev/errors` 的链接字符串，SVG 内联图标的 `xmlns` 里有 `www.w3.org`。这两个都是字符串常量，浏览器不会为它们发请求。豁免范围写在 `scripts/check-offline.mjs` 的 `URL_ALLOWLIST` 里，只有这两个域名。

验证方法：打开 DevTools 的 Network 面板，勾上 Disable cache，刷新，除了首次加载的静态文件，应该一条请求都没有。

---

## 浏览器支持

本工具按能力分三层，界面会诚实地告诉你当前用的是哪一层。

| 层 | 环境 | 记录存在哪 | 每次练习生成 .md | 权限记住 |
|---|---|---|---|---|
| A | Chrome / Edge 桌面版（86+） | 你自己选的文件夹 | 是 | Chrome 122+ 可记住 |
| B | Chrome Android 132+ | 浏览器私有目录（OPFS） | 能导出 | 每次需重新授权 |
| C | iOS Safari、Firefox、macOS Safari | 浏览器私有目录（OPFS） | 能导出 | 不需要 |
| 兜底 | 更旧的内核 | IndexedDB | 只能导出 JSON | 不需要 |

**不做兼容承诺**：Firefox 与 Safari 不支持 File System Access API，Mozilla 的官方立场是 negative，WebKit 是 oppose，短期不会变。这两类浏览器走导入导出，功能完整，只是没有「直接写进你选的文件夹」这一步。

数据不会因为换浏览器而自动迁移。跨设备请用「数据」页导出 JSON，在另一台设备上导入。

---

## 数据在哪

- **没有服务端。没有账号。没有遥测。** 仓库里没有任何统计代码，`check:offline` 会拦住
- A 层：每张卡就是你文件夹里的一个 `.md`，文件名形如 `2026-12-11-1030-考砸了-a1b2c3d4.md`
- front matter 存 `id / schemaVersion / createdAt / reviewDueAt`，正文是五个 `##` 段落。Obsidian、VS Code、任何 Markdown 编辑器都能直接打开
- 不要手动改 front matter 里的 `id`。改了，这个文件就对不上之前的记录了
- **JSON 是唯一能完整还原的格式**。「数据」页可以随时导出，也能重新导入，导入按 `id` 去重，同 id 的回看记录取较新的那份
- Markdown 合集导出只是给人看的阅读副本，不适合再拆回单卡

---

## 非目标

这些东西不会做，不要提 issue：

- 量表、评分、诊断、筛查
- 危机评估、风险分级
- 疗愈建议、练习推荐、认知偏差标签
- 社交、社区、分享、排行榜
- 账号、云同步、服务端
- 付费版、订阅
- 通用 AI 聊天框
- 用药、就医、治疗相关的一切

---

## 关于 AI

V0 没有 AI，也不打算在主仓库里加。

如果将来要加，约束先写在这里：

- 放在独立仓库或独立包里，**主仓库零依赖**
- **默认关闭**，不开启时不存在任何相关代码路径
- 用户的 API key 只存本地，不进日志、不进遥测、不进任何导出文件
- 云端模式每一次都要明确告知「这次会发送哪几条记录」，并要求逐次确认

---

## 引用数据的口径

README 与文档里如果出现任何比例数字，必须同时满足三条：

1. **标清口径**：是谁做的调查、样本量、用的什么量表、哪一年
2. **多口径并列**：同一个指标存在多个数时全部列出，不挑最大的那个
3. **筛查阳性 ≠ 临床诊断 ≠ 付费用户**：筛查量表检出的是「风险」或「症状」，不是诊断结论

本仓库目前不引用任何使用数据。这个工具不采集使用数据，因此也不存在「多少人在用」的内部数字。

---

## 开发

```bash
npm ci
npm run dev            # 本地开发
npm run build          # 类型检查 + 构建
npm run check:offline  # 零网络检查
npm run check:roundtrip # 数据往返检查
npm run verify         # 上面两项一起跑
```

技术栈：TypeScript + React + Vite，纯静态产物，无服务端。依赖只有 5 个开发依赖 + 2 个运行时依赖，全部列在 `deps-allowlist.json`。

新增依赖需要同时改 `deps-allowlist.json` 并在 PR 里说明为什么非加不可。CI 会拦。

---

## 参与

- 提 issue 前先看「非目标」，不在里面的再提
- 报 bug 请写清浏览器、系统、用的是哪一层存储
- 不要提交任何真实的使用者记录，包括你自己的。示例文字用虚构内容

---

## 许可

[MIT](./LICENSE)。免责与数据风险见 [DISCLAIMER.md](./DISCLAIMER.md)。

MIT 原文不做修改，是为了让 GitHub 能正确识别许可证。额外的免责条款单独放在 DISCLAIMER.md 里，两者不冲突。
