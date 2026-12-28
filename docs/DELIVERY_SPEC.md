# 交付结构与格式说明 / Delivery Spec

## 1. 交付单元

本单交付 **1 套「可运行游戏工程」评测材料**，由以下部分组成：

- 同一项目下两个独立可运行版本：`v0.1.0` 与 `v0.2.0`；
- 版本历史（`CHANGELOG.md`、`.git` 提交与标签）；
- 设计资料（`docs/DESIGN.md`、`docs/VERSION_PAIR.md`）；
- 来源、权利与验收说明（`docs/PROVENANCE.md`、`docs/ACCEPTANCE.md`、`LICENSE`、本文件）；
- 可复现验证（`tests/`、`tools/`、`verification/`）；
- 可供量清单（`inventory.json`）与文件校验清单（`manifest.sha256`）。

`release/echo-lighthouse-b3-01.zip` 是上述目录的便捷压缩包，额外保留 `.git` 以便离线查看版本历史；不包含 `release/` 自身与临时 Chrome 配置目录。`.git/` 与临时目录不参与 `manifest.sha256`；由运行改写的 `verification/browser-smoke.json`、`verification/node-test.txt` 与 `verification/screenshots/` 也不参与哈希（`verification/README.md` 参与）。

## 2. 文件树

```text
project/
├─ index.html                    交付索引页（运行与文档入口）
├─ README.md                     一页式总览与复核命令
├─ CHANGELOG.md                  版本历史
├─ LICENSE                       CC0 1.0 法律文本
├─ package.json                  Node 脚本清单（无 npm 依赖）
├─ inventory.json                本单内容与可供量
├─ manifest.sha256               核心交付文件 SHA-256
├─ .gitignore
├─ .gitattributes                文本 LF 保护与二进制声明
├─ docs/
│  ├─ ACCEPTANCE.md              验收标准逐条对应与证据
│  ├─ DELIVERY_SPEC.md           本文件：结构、格式、运行方式
│  ├─ DESIGN.md                  玩法、规则、关卡表、架构与边界
│  ├─ PROVENANCE.md              来源、授权与合规登记
│  └─ VERSION_PAIR.md            版本配对契约与评测探针
├─ v0.1/                         独立可运行原型（3 关，单色）
│  ├─ index.html
│  ├─ styles.css
│  ├─ assets/logo.svg
│  ├─ assets/favicon.svg
│  └─ src/{core.js,levels.js,main.js}
├─ v0.2/                         独立可运行完整版（6 关，冷暖双色）
│  ├─ index.html
│  ├─ styles.css
│  ├─ assets/logo.svg
│  ├─ assets/favicon.svg
│  └─ src/{core.js,levels.js,main.js}
├─ tests/
│  ├─ core.test.cjs              规则、颜色、关卡与配对断言
│  └─ structure.test.cjs         目录、格式、来源与可用量检查
├─ tools/
│  ├─ serve.cjs                  仅绑定 127.0.0.1 的静态服务器
│  ├─ browser-smoke.cjs          无头 Chrome 真实鼠标/键盘回归
│  ├─ make-manifest.cjs          生成 manifest.sha256
│  └─ package.cjs                生成 release zip
├─ verification/
│  ├─ README.md                  证据生成方式与含义
│  ├─ browser-smoke.json         浏览器回归机器可读结果
│  └─ screenshots/*.png          v0.1/v0.2/移动视口截图
└─ release/
   └─ echo-lighthouse-b3-01.zip  交付压缩包（含 .git 与核心文件；不含自身与临时文件）
```

## 3. 格式与编码

| 类别 | 格式 | 说明 |
| --- | --- | --- |
| 页面 | HTML5 | `v0.1/index.html`、`v0.2/index.html`、根 `index.html`；无外部引用 |
| 样式 | CSS3 | 单文件；变量、Grid、Flex、媒体查询、`prefers-reduced-motion` |
| 逻辑 | 原生 JavaScript（ES2018 语法） | UMD 规则模块 + IIFE 页面脚本；无打包步骤、无框架、无依赖 |
| 关卡数据 | JavaScript 对象 | 每关一个对象，字段见 `docs/DESIGN.md` 第 4 节 |
| 素材 | SVG 1.1 | 两枚原创矢量文件/版本；CSS/SVG 绘制棋盘与光束 |
| 声音 | WebAudio 实时合成 | 无音频文件；振荡器与增益包络在 `src/main.js` 中 |
| 文档 | Markdown（UTF-8，LF） | 本包全部 `.md` 文件 |
| 数据与清单 | JSON（UTF-8） | `inventory.json`、`verification/browser-smoke.json`、`package.json` |
| 校验 | SHA-256 文本 | 每行 `<hex>  <relative-path>`，相对 `project/`，可用 `sha256sum -c`（类 Unix）或 `npm run manifest -- --check` 核对 |
| 压缩包 | ZIP（Deflate） | 由 `tools/package.cjs` 生成，根目录为 `project/` 内容并保留 `.git`；不含压缩包自身
| 版本库 | Git | 项目根存在 `.git`，含 `v0.1.0`、`v0.2.0` 标签与提交历史 |

所有文本文件为 UTF-8、LF 换行（PNG/ZIP 为二进制）。脚本不生成或修改仓库外的文件；浏览器回归的临时配置目录位于 `verification/.chrome-smoke-*`，结束后清理。

## 4. 立即运行

### 方式 A：本机静态服务器（推荐，也是回归脚本使用的方式）

```powershell
node tools/serve.cjs 8238
```

打开 <http://127.0.0.1:8238/>。服务器只用 Node 内置模块，绑定 `127.0.0.1`，不读取密钥、不访问外网。也可以分别打开：

- v0.2：<http://127.0.0.1:8238/v0.2/>
- v0.1：<http://127.0.0.1:8238/v0.1/>

### 方式 B：文件直接打开

用现代浏览器直接打开 `v0.2/index.html`（或 `v0.1/index.html`）。页面不发起网络请求；本轮已用 headless Chrome 验证 `file://` 下初始页面、样式、脚本与棋盘可加载（截图 `verification/screenshots/v0.2-file-protocol.png`）。部分浏览器会限制 `file://` 下的 `localStorage`，代码会静默降级，棋盘仍可玩；并未对 `file://` 的存储/音效交互做完整回归，若行为与服务器模式不同，以方式 A 为准。

**运行环境：**

- 游玩：现代桌面或移动浏览器。本轮真实浏览器验证环境为 Chrome 159（headless，1440×1200 视口与 390×844 移动视口）；Firefox/Safari 未在本轮实测，不据此声称通过。
- 规则测试：Node.js（内置 `node:test`；本包使用 Node 24 验证）。
- 浏览器回归：Node.js 22+（内置 `WebSocket`/`fetch`）与本机 Chrome/Chromium/Edge 可执行文件；可通过环境变量 `CHROME_PATH` 指定路径。回归不安装任何 npm 包。

## 5. 验证步骤与预期结果

```powershell
npm test              # 规则 + 结构/来源/可用量检查
npm run test:browser  # 真实点击与键盘通关
npm run test:all      # 两者都跑
```

**`npm test` 的预期：**

- 全部规则测试通过，覆盖：镜面反射律与对合、直射/墙体阻断/光源吸收、颜色匹配、双束交叉、越界与重叠拒绝、v0.1 单色语义、v0.1/v0.2 前三关几何配对、九关最短步数 = `par`。
- `structure.test.cjs` 通过：目录/许可/可用量/清单一致，页面无远程脚本或外链素材，引用本地资源存在。

**`npm run test:browser` 的预期：**

- 写入 `verification/browser-smoke.json`，字段包括：
  - `checks["v0.1"].levels`：3 条，每关 `solved: true`、`moves == par`、`banner: true`；
  - `checks["v0.2"].levels`：6 条，同样逐关记录 `id / par / moves / targetCount / beams / solved / banner`；
  - `checks["v0.2"].keyboard`：方向键选区、Enter 旋转、N 前进、R 重置、M 音效切换均为 `true`；
  - `checks["v0.2"].responsive`：390×844 下无横向溢出、棋盘完整落在视口内；
  - `checks.noConsoleErrors`、`noExternalRequests`、`noHttpErrors` 均为 `true`。
- 生成/更新四张截图（v0.2 第 4、6 关通关、v0.1 第 3 关通关、v0.2 移动视口）。截图是浏览器原始渲染，不是外部素材。

人工可复核的截图与 JSON 说明见 `verification/README.md`。

## 6. 输入、依赖与必要权限

- **客户输入：** 无。工程自带关卡、视觉、音频合成与文档，不依赖客户数据、账号、API、密钥或内网资源。
- **运行权限：** 浏览器内执行本地脚本；v0.2 可选择写入本站 `localStorage`（最佳步数、音效开关）。没有文件系统访问、摄像头、麦克风、定位或网络请求。
- **测试权限：** 规则测试只读工程文件。浏览器回归启动本机指定的 Chrome/Edge（headless）并通过临时用户数据目录运行，但只访问 `127.0.0.1` 上的本地服务器；不登录任何账户、不访问外网、不读取浏览器中的其他资料。
- **无需安装：** 无 `npm install`、无 Python 依赖、无全局包。`package.json` 仅定义脚本。
- **联网：** 运行与测试过程均不访问外部域名。产物生成命令（`manifest`/`package`）也只读写本目录。

## 7. 完成度、交付时间与修改边界

### 已完成（投标时即可复核）

- 两套可运行工程、九个可通关版本关卡实例、全部设计/许可/来源/验收文档、规则测试、浏览器回归与截图、校验清单工具。
- 当前状态是「样例成果已生成并在本机工作区验证」；正式提交给买家时由中标交付流程附带最终版压缩包与哈希。

### 中标后剩余工作（本单报价覆盖）

- 交付前最终复跑、`manifest.sha256` 与 `release/echo-lighthouse-b3-01.zip` 生成及一致性确认；
- 按买家验收意见做文档/缺陷层面的修订；
- 验收答疑与交付说明（中文）。

**预计交付时间：** 中标后 8 小时内。**修改边界：** 本单价格包含至多 2 轮在本单规格内的缺陷修复与文档澄清；新增关卡、颜色/机制扩展、换主题、原生移动端或后端、托管部署、其他两类评测素材不在本单内，需另单确认。响应中会区分「已验证」「未在本轮验证」与「中标后计划」，不把计划写成现状。

## 8. 可供量

以 `inventory.json` 为准（字段名固定、便于机器读取）：

- `thisOrder.sets`: **1**；
- `availability.stockAfterThisOrder`: **0**（本单之后无已就绪现货）；
- `availability.additionalWithin72h`: **2**（同规格、独立主题套件，需另单确认后 72 小时内制作并验证）；
- `availability.sustainedPerWeek`: **2**（持续节奏；以单套完整双版本、关卡、文档与回归测试计）。

当前仅为本单交付 1 套；不将计划产能声称为现有库存。追加套件按同规格另行报价，不包含在本单价格内。

## 9. 交付包制作与校验

```powershell
npm run manifest      # 重新生成 manifest.sha256（排除 .git、release、临时目录与运行生成的验证产物）
npm run manifest -- --check
npm run package       # 生成 release/echo-lighthouse-b3-01.zip
```

`manifest.sha256` 不包含自身、`release/`、`.git/`、`verification/.chrome-smoke-*`，也不包含每次运行会改写的 `verification/browser-smoke.json`、`verification/node-test.txt` 与 `verification/screenshots/`；`verification/README.md` 与全部源码/文档/测试/工具均在清单内。文件集合或核心文件变化后应重新生成；结构测试会检查清单覆盖完整且哈希一致。

压缩包内的 `.git` 带有提交与标签，可在解压目录直接运行 `git log --oneline --decorate`、`git tag --list` 查看版本历史；压缩包不包含自身，解压后可运行 `npm run package` 重新生成 `release/echo-lighthouse-b3-01.zip`。
