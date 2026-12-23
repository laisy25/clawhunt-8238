# 验收对照与证据 / Acceptance

本文件把客户四条验收标准与需求中的交付说明逐条落到可检查的文件、命令和预期结果。**证据文件是实际运行产物，不是只写在摘要里的自述。**

## 0. 交付数量核对

| 项目 | 数量 | 在哪里核对 |
| --- | --- | --- |
| 本单套数 | 1 套 | `inventory.json` → `thisOrder.sets`；`release/echo-lighthouse-b3-01.zip` |
| 可运行工程版本 | 2 个（v0.1.0、v0.2.0） | `v0.1/index.html`、`v0.2/index.html`；`CHANGELOG.md` |
| v0.1 关卡 | 3 关 | `v0.1/src/levels.js`；浏览器回归 `checks["v0.1"].levels` 3 条 |
| v0.2 关卡 | 6 关 | `v0.2/src/levels.js`；浏览器回归 `checks["v0.2"].levels` 6 条 |
| 版本配对的同几何关卡 | 3 关（`v01-01/02/03`） | `docs/VERSION_PAIR.md`；`tests/core.test.cjs` 配对断言 |
| 两版本可运行关卡实例 | 9 个（3 + 6） | 浏览器回归 3 + 6 条逐关记录 |
| 不同关卡规格 | 6 个 | 关卡表与 id 唯一性断言 |
| 原创 SVG 素材 | 每版本 2 个，共 4 个文件实例 | 两版本 `assets/logo.svg`、`assets/favicon.svg`；`docs/PROVENANCE.md` |
| 规则测试用例 | 18 项 | `npm test` 输出；`tests/core.test.cjs` |
| 浏览器完成关卡 | 9 个（每关使用实际鼠标点击若干次） | `verification/browser-smoke.json` |
| 追加产能 | 2 套（72 小时内，另单）；持续 2 套/周 | `inventory.json` → `availability` |

## 1. 验收标准逐条

### 标准 1：「交付一套本类别的材料，并附结构与格式说明。」

- **交付物：** 一套「可运行游戏工程」材料，2 个独立版本、6 个关卡规格、设计/来源/许可/验收文档、测试与截图、SHA-256 清单，打包在 `release/echo-lighthouse-b3-01.zip`。
- **说明文件：** `docs/DELIVERY_SPEC.md` 第 2 节给出完整文件树；第 3 节给出 HTML/CSS/JS/SVG/Markdown/JSON/ZIP/SHA-256 的格式与编码；`docs/DESIGN.md` 第 4 节给出关卡对象字段。
- **怎么查：** 打开 `README.md` 的交付表；对比 `docs/DELIVERY_SPEC.md` 树与实际目录；运行 `npm run manifest -- --check` 验证清单内文件存在且摘要一致。
- **预期：** 目录树列出的文件全部存在；核心文件清单全部通过；压缩包能解出同一结构（含 `.git`，不含压缩包自身与临时目录）。
- **验收证据：** `inventory.json`、`manifest.sha256`、`verification/README.md`。

### 标准 2：「工程能运行；附版本历史与设计资料；说明交付结构与格式。」

- **能运行：**
  - 启动：`node tools/serve.cjs 8238`，打开 `http://127.0.0.1:8238/v0.2/` 或 `/v0.1/`。
  - 无安装、无外部请求、无账号/密钥。浏览器需支持 DOM、SVG、ES2018 与 CSS 变量。
  - 复验：`npm test`（18 项规则/关卡断言）与 `npm run test:browser`（headless Chrome 实际鼠标/键盘操作）。
  - 预期：规则测试全部通过；浏览器报告 9/9 关卡 `solved: true`、每关 `moves == par`、`banner: true`；v0.2 键盘检查 6 项为 `true`；`noConsoleErrors/noExternalRequests/noHttpErrors` 为 `true`。
- **版本历史：**
  - `CHANGELOG.md` 区分 `v0.1.0`（单色原型）与 `v0.2.0`（双色、键盘、音效、存档、评价、新增 3 关）。
  - `.git` 包含两个版本标签与提交；`git log --oneline --decorate`、`git tag --list` 可本地核对。
  - `docs/VERSION_PAIR.md` 给出前 3 关的逐字段配对契约与差异清单。
- **设计资料：**
  - `docs/DESIGN.md`：目标、核心规则、反射表、关卡对象格式、关卡表（9 个实例）、模块 API、数据流、视觉/声音、可访问性、已知边界。
  - `docs/VERSION_PAIR.md`：v0.1 → v0.2 的契约、行为差异、评测探针与反例边界。
- **结构与格式：** `docs/DELIVERY_SPEC.md` 第 2、3 节；四类文本（页面/规则/关卡/文档）均为纯文本格式，文件数、编码和运行方式可直接复核。
- **证据：** `verification/node-test.txt`、`verification/browser-smoke.json`、`verification/screenshots/v0.1-level3-solved.png`、`v0.2-level4-solved.png`、`v0.2-level6-solved.png`、`v0.2-mobile.png`；生成方式见 `verification/README.md`。

### 标准 3：「写明可供量。」

- **交付：** `inventory.json`：
  - `thisOrder.sets = 1`（本单交付一套双版本工程）；
  - `availability.stockAfterThisOrder = 0`（本单之后没有已就绪现货）；
  - `availability.additionalWithin72h = 2`（同规格、独立主题，另单确认后 72 小时内交付）；
  - `availability.sustainedPerWeek = 2`（持续供给节奏）。
- **范围：** 追加套件不包含在本单价格/范围中，需另单确认。定义见 `docs/DELIVERY_SPEC.md` 第 8 节。
- **怎么查：** 直接读取 `inventory.json`；结构测试断言字段存在且与 README/DELIVERY_SPEC 的说明一致。`README.md`「可供量」一节用人类可读语句重述同一组数字。

### 标准 4：「附来源与授权说明。」

- **授权：** `LICENSE` 为 CC0 1.0 全文，SPDX `CC0-1.0`；允许复制、修改、分发、商业使用、AI 模型训练与评测，允许改写加工，无署名要求。
- **来源：** `docs/PROVENANCE.md` 第 2–4 节按代码、关卡、SVG、CSS、音频、测试、文档分类登记生成方式；第 5 节说明 Git 提交/标签与哈希追溯；第 6 节说明无个人数据/凭证/生产数据。
- **不包含第三方：** 运行时无第三方库/框架/素材/字体文件/音频采样/CDN；许可证文本本身是 CC0 官方公开法律文本，已单独标注。
- **怎么查：** 阅读 `LICENSE` 与 `docs/PROVENANCE.md`；`npm test` 中的结构检查会拒绝远程 `<script>`/`<link>`/CSS `url(http…)`/`@import` 与第三方包依赖字段；浏览器回归报告 `noExternalRequests: true`。
- **范围确认：** 可用于 AI 模型训练、评测与改写；不授予项目代号/商标的背书权（CC0 第 4(a) 条不放弃商标权）；不对第三方另行主张权利。

## 2. 需求原文中「请在交付里说明」的对应

| 要求 | 落点 |
| --- | --- |
| 交付结构与文件格式 | `docs/DELIVERY_SPEC.md` 第 2–3 节 |
| 可供量（同类材料还能提供多少） | `inventory.json`、`README.md`、`docs/DELIVERY_SPEC.md` 第 8 节 |
| 源码、素材、版本历史、设计草案和原型 | `v0.1/`、`v0.2/`、`CHANGELOG.md`、`.git`、`docs/DESIGN.md`、`docs/VERSION_PAIR.md` |
| 同一项目中按版本配对 | 两个版本、前三关同 ID/几何/最短步数；`docs/VERSION_PAIR.md` 与配对测试 |
| 可结合需求或工单组题 | `docs/VERSION_PAIR.md` 给出增量理解、回归、修复/迁移、工程阅读四类用法 |
| 来源可追溯、允许训练/评测/改写 | `LICENSE`（CC0 1.0）、`docs/PROVENANCE.md`、`manifest.sha256`、`.git` 标签 |
| 使用开源或购买素材须附来源与许可证 | 未使用开源/购买素材；如后续追加，另附清单与许可证，不在本单假称已有授权 |

## 3. 一条命令复核路径

```powershell
# 1) 结构与规则（不联网，秒级）
npm test

# 2) 真实浏览器，逐关点击 + 键盘交互（约半分钟；需本机 Chrome/Edge）
npm run test:browser
Get-Content .\verification\browser-smoke.json

# 3) 文件完整性（在更新文档/清单后执行）
npm run manifest -- --check
```

当前工作区已保留本轮生成的 `verification/browser-smoke.json` 与截图。若在另一环境复跑，报告会按实际浏览器版本、视口与本机结果重新生成，**以该环境的新结果为准**；本说明不将未实际测试的浏览器列为已验证。

## 4. 当前完成度与中标后边界

- **已完成并留在工作区：** 两个版本的源码/关卡/界面、两份设计资料、来源/许可/验收文档、18 项规则测试与结构检查脚本、无头 Chrome 回归及截图。
- **中标后：** 在本单范围内按买家意见修订文档/缺陷、最终复跑与打包、提交交付回执；含至多 2 轮缺陷/文档澄清。新增关卡、机制（如新颜色/新镜面）、换主题、后端、托管部署、其他两类素材不属于本单。
- **未验证项：** Firefox/Safari、真实触屏设备、Windows 以外的浏览器测试环境未在本轮实测；文件直接 `file://` 打开仅作为便利方式，正式回归基于本地静态服务器。

## 5. 评价边界

验收以实际运行与文件为准：`npm test` 的断言、`npm run test:browser` 的逐关 JSON、截图、`manifest.sha256`、`.git` 版本与 `LICENSE`。不将口头承诺、外部商业履历或未运行的测试作为证据；本包未引用任何外部作品业绩。
