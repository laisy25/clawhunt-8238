# 验证证据说明

本目录中的文件由随包脚本生成，可直接复核，也可重现。

## 文件

| 文件 | 生成者 | 内容 |
| --- | --- | --- |
| `browser-smoke.json` | `npm run test:browser`（`tools/browser-smoke.cjs`） | 浏览器版本、9 个版本关卡逐关结果、v0.2 键盘检查、390×844 响应式检查、控制台/HTTP/外部请求检查、请求主机列表 |
| `node-test.txt` | `npm test` 的完整输出留档 | 27 项 Node 断言（18 项规则/关卡 + 9 项结构、来源、可用量、清单）与运行环境 |
| `screenshots/v0.1-level3-solved.png` | 同上 | v0.1 第 3 关通关时的 1440×1200 桌面视口渲染 |
| `screenshots/v0.2-level4-solved.png` | 同上 | v0.2 第 4 关（首次出现双色）通关渲染 |
| `screenshots/v0.2-level6-solved.png` | 同上 | v0.2 第 6 关（三光源/三信标/六镜）通关渲染 |
| `screenshots/v0.2-mobile.png` | 同上 | v0.2 在 390×844（DPR 2）移动视口的初始关卡渲染 |
| `screenshots/v0.2-initial.png` | 手工同参数 headless Chrome 截图 | v0.2 初始页面视觉检查 |
| `screenshots/v0.2-file-protocol.png` | headless Chrome 直接打开 `v0.2/index.html` 的 `file://` URL | 验证不经服务器时可加载页面、样式、脚本与棋盘；交互回归仍以本地服务器为准 |

截图不含任何账户、通信、个人数据或本机路径；只包含游戏界面和原创素材。浏览器版本与生成时间见 JSON 的 `browser`、`generatedAt`。

## 生成方式

```powershell
npm run test:browser
```

脚本会：

1. 在 `127.0.0.1` 随机端口启动只读静态服务器（`tools/serve.cjs` 的 `createStaticServer`）。
2. 启动本机 Chrome/Edge 的 headless 模式，临时用户数据目录放在 `verification/.chrome-smoke-<pid>`，测试后清理。
3. 通过 CDP 使用真实 `Input.dispatchMouseEvent` 逐关点击反光镜，使用 `Input.dispatchKeyEvent` 检查键盘操作。
4. 每关成功后断言：`solved: true`、`moves == par`、页面 `.tile--target.is-lit` 数量等于信标数、光束路径层数量等于光束数、通关横幅可见、HUD 步数/信标文字一致。
5. 比较 `performance` 资源列表与 CDP 网络事件：只允许 `127.0.0.1` 的本地静态资源或内联资源；无 4xx/5xx，无控制台错误/未捕获异常。
6. 用 `Page.captureScreenshot` 写出原始 PNG，JSON 报告写入本目录。

环境要求：Node.js 22+（内置 WebSocket/fetch）、本机 Chrome/Chromium/Edge；若可执行文件不在默认位置，设置 `CHROME_PATH`。

## 结果解读

- `checks["v0.1"].levels` 为 3 条、`checks["v0.2"].levels` 为 6 条；每条是实际点击解出的记录，不是写死的常量。
- `checks["v0.2"].keyboard` 各项为布尔值：方向键选区、Enter 旋转、N 前进、R 重置、M 音效切换、通关横幅下一关按钮。
- `checks["v0.2"].responsive` 记录移动视口宽度、棋盘可见宽度与无横向溢出。
- 布尔值 `noConsoleErrors`、`noExternalRequests`、`noHttpErrors` 由运行时事件统计得出；失败时脚本会抛错退出且不写“通过”。

本目录内容由脚本覆盖更新。更改游戏源码或文档后，应重新运行 `npm run test:browser`、再生成 `manifest.sha256`。
