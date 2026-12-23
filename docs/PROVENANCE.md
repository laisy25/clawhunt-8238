# 来源、授权与合规登记 / Provenance

## 1. 结论

本包是 **《回声灯塔》原创工程样本**：

- 代码、关卡、SVG、CSS 视觉、界面文案、测试与文档，均在 2026-12-23 为订单 8238 的 B3-01/03「可运行游戏工程」样例在受控工作目录内编写/生成；
- 全部内容以 **CC0 1.0 Universal** 贡献至公共领域（`LICENSE`，SPDX：`CC0-1.0`）；
- 授权允许为 **AI 模型训练与评测** 而复制、使用、展示、分发，并允许 **改写、加工、再分发与商业使用**；无署名、非商业、禁止衍生等限制；
- 不含第三方游戏代码、框架、美术包、字体文件、音效采样、真实生产数据、有效凭证、个人隐私信息或其他无权对外交付的内容。

> 说明：`LICENSE` 中的 CC0 法律文本来自 Creative Commons 官方公开文本，仅作许可证声明使用，不是游戏素材，也不改变本包其余内容均为原创的事实。

## 2. 项目署名

- 项目名：**回声灯塔 / Echo Lighthouse**。
- 版本：`v0.1.0`（单色原型）、`v0.2.0`（双色完整版）。
- 署名代号：`B3-01 Studio`（仅用于 Git 提交与许可证标记；不包含真实个人姓名、邮箱或组织信息）。

## 3. 逐类来源

| 类别 | 文件 / 位置 | 生成方式与来源 | 权利状态 |
| --- | --- | --- | --- |
| 规则引擎 | `v0.1/src/core.js`、`v0.2/src/core.js` | 本次从零编写的 UMD 纯函数；方向、反射表、追踪、BFS 由作者定义 | CC0 1.0，原创 |
| 关卡数据 | 两版本 `src/levels.js` | 本次手工设计的格子坐标与镜面初始态；v0.2 前三关为 v0.1 的几何配对超集 | CC0 1.0，原创 |
| 页面与交互 | 两版本 `src/main.js`、`index.html` | 本次从零编写的 DOM 渲染、点击/键盘、评价、存储降级与 WebAudio 合成 | CC0 1.0，原创 |
| 视觉样式 | 两版本 `styles.css` | 本次从零编写的 CSS 变量、渐变、棋盘、镜面/信标/墙体、响应式与 reduced-motion | CC0 1.0，原创 |
| 矢量素材 | 两版本 `assets/logo.svg`、`favicon.svg` | 本次用 SVG 手写路径/渐变生成；无描摹、无外部图库、无 AI 生图供应商 | CC0 1.0，原创 |
| 光束图形 | 页面运行时生成的 `<svg><path>` | 由关卡追踪结果与坐标实时生成；不是外部素材 | 随项目 CC0 1.0 |
| 音效 | `v0.2/src/main.js` 的 `tone()`/`playRotate()`/`playSolved()` | WebAudio 振荡器与包络实时合成；无音频文件、无采样、无第三方音源 | 随项目 CC0 1.0 |
| 字体 | 无文件 | CSS 只按名称引用系统字体栈（Segoe UI、Microsoft YaHei、Palatino 等），不随包分发字体文件 | 不涉及字体文件再分发 |
| 测试与工具 | `tests/`、`tools/` | 本次从零编写的 Node 内置模块与原生 WebSocket CDP 客户端；未安装 npm 包 | CC0 1.0，原创 |
| 文档与截图 | `README.md`、`docs/`、`verification/` | 本次撰写的说明；截图为 headless Chrome 对本地页面实际渲染所得 | CC0 1.0，原创 |
| 许可证文本 | `LICENSE` | Creative Commons 官方 CC0 1.0 法律文本（公开文本） | CC0 发布方声明；仅作许可证文本 |

### 未使用清单（明确排除）

- 没有 Three.js、Phaser、PixiJS、React、Vue、Vite、Webpack 或任何第三方运行时/构建库；
- 没有 Bootstrap、Tailwind、Font Awesome、Google Fonts、外部 CDN 资源；
- 没有第三方图片、纹理、精灵图、音乐、音效、3D 模型、关卡模板或数据集；
- 没有包含或调用真实用户数据、生产日志、账号、Cookie、API key、令牌、密码；
- 没有从外部网站抓取游戏素材或代码；`assets/` 中全部是手写 SVG。

## 4. 功能来源与原创性说明

- **概念与关卡：**「灯塔—反射镜—彩色光束—信标」为该样例新设定的题目与布局；关卡坐标由设计者编写，最短步数由包内 BFS 证明。即使某些电子游戏存在相似的光线反射玩法，本包未复制任何既有作品的代码、美术、音频、关卡地图或文字。
- **代码：** 所有算法（方向表、镜面反射、逐格追踪、路径去重、BFS、DOM 渲染、输入处理）均在本目录实现。没有复制粘贴的第三方源码片段。
- **素材：** 两枚 SVG 使用本次手写的几何路径与渐变；棋盘、墙纹、镜面、信标、光束和选中环均由 CSS/运行时 SVG 生成。截图是这些原创元素的界面渲染。
- **声音：** 由 WebAudio 振荡器在用户操作后实时合成；不包含任何录音或合成器采样文件。
- **文本：** 文档、关卡名、提示语和测试说明为本次撰写；不引用受版权保护的剧情、角色名或大段外部文本。

## 5. 版本追溯

- **磁盘内容：** 源码、素材、文档、测试、工具与校验清单本身按 `manifest.sha256` 的清单用相对路径核对 SHA-256；回归运行生成的 `verification/browser-smoke.json`、测试日志 `verification/node-test.txt` 与截图每次会重写，故按 `verification/README.md` 所述重新生成与核对，不在核心哈希清单内。`npm run manifest` 可重建核心清单。
- **代码谱系：** 项目根为 Git 仓库，包含 v0.1 初始提交、v0.2 增量提交及 `v0.1.0` / `v0.2.0` 标签。可用以下命令复核（不依赖远程）：

```powershell
git log --oneline --decorate
git tag --list
git show --stat v0.1.0
git show --stat v0.2.0
```

- **配对关系：** v0.2 前 3 关与 v0.1 的几何/ID/par 一致性由 `tests/core.test.cjs` 的配对断言检查，详见 `docs/VERSION_PAIR.md`。
- **验证轨迹：** `verification/browser-smoke.json` 记录浏览器版本、关卡完成结果与检查布尔值；`verification/screenshots/` 保存渲染证据。它们由随包脚本生成，不包含外部输入。

## 6. 隐私与合规

- 本包不含任何真实个人数据：没有姓名、邮箱、手机号、地址、身份证件、账号标识、IP 记录、聊天记录、图片人脸或设备指纹。
- Git 提交使用项目代号与 RFC 2606 保留域 `example.invalid` 作为邮箱，不对应真实邮箱地址。
- `tools/browser-smoke.cjs` 的临时 Chrome 用户目录只用于 headless 访问本地页面，运行后清理；不读取默认浏览器资料，不向外部主机发请求，不收集遥测。
- 游玩时 v0.2 的可选 `localStorage` 仅保存最佳步数（数值）与音效开关（布尔值），键为 `echo-lighthouse:v0.2:progress`；可由用户随时清除，不影响授权与内容。
- 不存在生产数据、有效凭证、个人隐私或第三方受限内容；因此无需额外取得第三方素材授权或做数据脱敏。

## 7. 授权范围摘要

| 使用方式 | 是否允许 | 依据 |
| --- | --- | --- |
| 复制、分发、公开演示 | 允许 | CC0 1.0 |
| 修改、翻译、改写、二次创作 | 允许 | CC0 1.0 |
| 商业使用、再许可、打包进产品 | 允许 | CC0 1.0 |
| 用于 AI 模型训练、微调、评测与基准构造 | 允许 | CC0 1.0 不受用途限制，无训练禁令 |
| 用于合成数据/改造样本 | 允许 | CC0 1.0 |
| 署名、标明来源 | 非强制，欢迎注明「Echo Lighthouse / CC0 1.0」 | CC0 1.0 无署名条件 |
| 使用项目名称/代号作商标背书 | 不授予商标权 | CC0 1.0 第 4(a) 条 |

完整法律文本以 `LICENSE` 为准；本摘要不替代许可证原文。

## 8. 来源复核命令

```powershell
# 查看运行时代码是否引用远程 URL（应无 http/https 请求；SVG 命名空间除外）
Select-String -Path .\v0.1\src\*.js,.\v0.2\src\*.js,.\v0.1\index.html,.\v0.2\index.html -Pattern 'https?://'

# 跑规则与结构/来源检查
npm test

# 跑真实浏览器回归并查看网络目标
npm run test:browser
Get-Content .\verification\browser-smoke.json
```

浏览器回归会从 `performance.getEntriesByType('resource')` 与 CDP 网络事件核对：所有请求都指向本地 `127.0.0.1` 临时静态服务器；无控制台错误、无 4xx/5xx。
