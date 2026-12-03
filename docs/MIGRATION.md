# 从 TurboWarp 解耦清单（engine）

结论：**引擎从未调用 Scratch API**，宿主耦合只有「一个文件 + 六个调用点」。`twphigros.js` 那层 1076 行外壳（head 59 + tail 1017）在 H5 里完全不需要。

## 一、耦合点（grep 实测，2026-12-03）

| 位置 | 作用 | H5 处置 |
|---|---|---|
| `src/rpcBridge.ts`（339 行） | 全部宿主通信：`window.parent.postMessage({namespace:'twphigros'})`，含 request/response 协议、`loadRpcFile` / `loadRpcArchive`、字体回填 | 改造成可选桥：检测不到父窗口 RPC 就不挂载；把「从宿主取谱面」换成「本地 `File` / `fetch(url)`」 |
| `src/index.ts:34` | 启动时给宿主发 `hostModuleStart` | 无父窗口时跳过 |
| `src/index.ts:1485` | `?embedded` 或 `__TWPHIGROS_EMBEDDED_HOST__` → 给 `body` 加 `embedded` class | 保留（纯 CSS 开关） |
| `src/index.ts:5501` | `loadRpcFile('twphigros-chart.json')` 走 RPC 取谱面 | 换成通用 `loadChart(file)` |
| `src/index.ts:5532` | `loadRpcArchive('twphigros-archive…')` 取整包资源 | 换成 `loadArchive(file)` |
| `src/index.ts:5648` | 宿主注入远程字体 `TwPhigrosRemoteFont` | 自带字体（`src/font.woff2` 已在工程里）或系统字体回退 |
| `src/utils/reader-route.js:6` | 文件名约定 `twphigros-chart.json` | 放宽为正则/类型判断 |

其余 `__twphigrosSeek` / `__twphigrosDump` / `__twphigrosBuild` 是**引擎自己的调试钩子**（本来就在 payload 里），H5 里可以保留，很好用。

## 二、已完成（2026-12-03 迁移）

- 仓库：`https://github.com/Hypixice/phi-play`（fork 自 `lchzh3473/sim-phi`），本地工作副本 `G:\h5-project\phiplay\`
- 目录迁到 `engine/`（原 sim-phi-main）+ `chart-converter/`（原 re/extends-main），根 `package.json` 统一 `npm run install:all / build / serve / test`
- `engine/node_modules/@sim-phi/extends` 重建为指向 `chart-converter` 的 junction
- `engine/package.json` 依赖改为 `"@sim-phi/extends": "file:../chart-converter"`
- 两个包均重新构建通过：转换器 `dist/index.js 35.29 kB`，引擎 `Build stamp: 2026-12-03 18:21 #6aed15f0 (48 source files)`、`script-1.5.9.2.js 616844 B`
- 静态服务冒烟：`http://127.0.0.1:5188/index.html` 打开正常，`__twphigrosBuild` 有值，`#uploader-upload` / `#btn-play` 存在，console 0 error
- 测试：`npm test` 35/35 通过。迁移后补齐了漂移的契约测试——`compatibility-scope` 的转换器路径改为 `chart-converter/`，
  判定宽度/触摸坐标的断言改为「同处后备画布像素域」（这是 11 月修 dpr 缩放后的真实契约），
  `judgement-contract` 的 `deltaTime < -0.22` 改为命名常量 `lateMiss`、`END_FADE_DURATION 0.67→1.0`、`hudOutTimer`，
  并新增两条 Hold 回归断言（条身与头同源不重复乘 `note.speed`、尾判窗口与条身长度无关）。

## 三、待做（P0）

1. `rpcBridge` 降级：`installRpcBridge()` 里先探测 `window.parent !== window` 且握手成功，否则直接 return；所有 `loadRpc*` 包一层 try/catch 落到本地加载。
2. 设置面板：渲染清晰度（低/中/高 → canvas 像素比）、谱面延时 ms、音效音量、自动演示开关。这些原本由 Tw 侧下拉框提供（`twphigros.js` tail 里的 `setParameter` 调用）。
3. 入口参数：支持 `?chart=<url>`、`#chart=<url>` 从链接加载谱面，为「作者分享可玩链接」铺路。
4. 音频手势解锁：首次点「播放」前插入一次 `AudioContext.resume()`。
5. 去掉 `G:\tw-codes\scripts\build-twphigros.mjs` 相关流程（那是把 dist 打成 base64 塞进 Scratch 扩展的步骤，H5 不需要）。

## 四、风险

- **远程字体**：宿主注入的字体一旦消失，曲名/难度字重会变；优先用工程内 `font.woff2`。
- **CORS**：谱面内引用的外链图片/音频（`fetch(..., {referrerPolicy:'no-referrer'})`）在独立域名下会被拦，需要同源代理或对象存储。
- **移动端性能**：噪域 + 位移贴图在 Canvas2D 上吃 CPU，先做「性能档」（关噪域/降分辨率），WebGL 化放到 V1.1。
- **持久化**：目前只有 localStorage 存 flip 这类偏好；若要缓存谱面/资源，换 IndexedDB。
- **许可**：上游为 GPL-3.0-only，本仓库必须同样开源（含修改说明）。

## UI 层与核心的边界（2026-12-04）

核心 `engine/` 只做「吃谱面 → 出画面与判定结果」，UI 层 `ui/` 负责一切界面与存档。

| 关注点 | 归属 | 说明 |
|---|---|---|
| 谱面解析、floor 积分、判定、渲染、噪域 | `engine/` | 与宿主无关，可单独打开 |
| 界面（开屏/章节/选曲/播放/结算/设置） | `ui/` | 来自设计稿 `ui-design/phigros_web_ui (5).html` |
| 本地存档（谱面/成绩/资料） | `ui/src/storage.ts` | IndexedDB `phiplay`，三个 store |
| rks / 挑战值 / 评级 | `ui/src/rks.ts` | 前 19 + 最高 1 / 20；评级阈值 φ≥100 V≥96 S≥92 A≥88 B≥82 C≥70 |
| 播放 | `ui/src/play-host.ts` | iframe 挂 `engine/index.html`，只用 RPC |

RPC 只在 `ui/src/play-host.ts` 里实现一次：`probe` → `ready` → `createArchive{url}` →
`setResourcePack{bytes}` → `setChartOffset/setMusicVolume/setSoundVolume` → `play`；
引擎回推 `progress` / `ended{score,accuracy,combo,maxCombo,perfect,good,bad,miss}` / `error`。

要换一套 UI，只替换 `ui/` 即可，`engine/` 不需要改动；反过来想让核心跑在别处（桌面壳、
Toy、别的前端框架），也只需要复用 `engine/src/rpcBridge.ts` 的协议。

### 推送大文件会卡死（环境相关）

系统代理 `127.0.0.1:7897` 下，git 走 HTTP/2 上传大对象（本例是 3.9MB 的 `ui/public/packs/phi-default.pack`）
会长时间无输出甚至挂住；`git config http.version HTTP/1.1` 之后同样的 push 立刻成功。
新机器上遇到 push 卡住先试这一条。
