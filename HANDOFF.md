# PhiPlay 交接文档

> 更新：2026-12-05 09:50 ｜ 当前提交：`0402e52`（+ 本交接文档提交） ｜ 线上：<https://hypixice.github.io/phi-play/play/>
>
> 这份文档面向「接手继续做」的人：说清现在是什么状态、改过哪些地方、怎么复现验证、还有哪些坑。
> 项目背景、目录结构、许可说明另见 [README.md](README.md)，本文不重复。

---

## 1. 一句话现状

纯 H5 的 Phigros 谱面播放器，**核心（`engine/`）与 UI（`ui/`）已经完全分离**，两者只通过
`iframe` + `postMessage`（命名空间 `twphigros`）通信。UI 套的是 `ui-design/phigros_web_ui (5).html`
那套设计稿，已上线 GitHub Pages，`main` 一推送就自动构建 + 契约测试 + 部署。

- 核心页：`/`（`engine/dist`）
- UI 版：`/play/`（`ui/dist`）——玩家实际用的入口
- 构建产物 `deploy/`：13.71 MB / 38 个文件；UI 主包 `index-CKLEomzx.js` 209,062 B、`index-CVRZdED_.css` 51,240 B；核心 `script-1.5.9.2.js` 689,660 B。

---

## 2. 最近几个提交（从新到旧）

| 提交 | 内容 |
| --- | --- |
| `0402e52` | 扫描线换成 WebGL 着色器（TriGridBase + u_time）、暂停恢复 3-2-1 倒计时、章节管理改自定义弹窗、加载过渡重建 |
| `88cd51d` | 扫描线球面三角格、设置页斜边长短互斥修正、账号卡右缘对齐斜边 |
| `f82515b` | 课题模式与扫描线背景、标题曲 8s 入场与闪屏、设置页布局修正、自定义材质包移入游玩页 |
| `10579b0` | 交接文档补充 2026-12-05 暂停/加载/选曲页/开发者模式一轮 |
| `8befa68` | 暂停面板接入核心、选曲页阴影与不透明度、加载过渡与粒子参数、开发者模式与 UI 细节 |
| `2c1f260` | 更名 biligros，重做演奏层加载过渡、延迟校准与评级口径 |
| `457a80a` | 打击测试区落键自动打击、自定义材质包、成绩口径修复、暂停键改用核心 HUD |
| `6a3adca` | 协议持久化、Phigros 字体、资源缓存、循环预览音频、常驻延迟校准、暂停面板与 UI 细节 |
| `cbe8e77` | 演奏层透传按键缩放与背景变暗，核心舞台随窗口铺满 |
| `e95c128` | 演奏层 iframe 接入核心（embedded 舞台铺满）、单设置项容错 |
| `973acd6` | 章节菜单与管理、延迟校准、章节 BGM、选曲预览，Pages 拆成 `/` + `/play` |

---

## 3. 本轮（2026-12-04）到底改了什么

按玩家反馈逐条列，括号里是落点文件。

### 3.1 成绩口径（最关键的一个 bug）

- **症状**：结算与选曲页准确率显示 `1.00%`，评级算成 `F`。
- **根因**：核心 `engine/src/components/Stat.ts:56-59` 的 `accNum` 返回 **0~1 的比例**（`accStr` 才乘 100），
  而 UI 全程按百分数使用；`ui/src/play-host.ts` 的 `toResult()` 直接透传了 0~1。
- **修法**：
  - `ui/src/play-host.ts` `toResult()`：`const accRatio = num('accuracy'); acc: accRatio <= 1 ? accRatio * 100 : accRatio`
  - `ui/src/main.ts` 新增 `normalizeStoredScores()`（在 `refreshAll()` 里跑）：旧存档 `acc>0 && acc<=1` 时
    乘以 100 并用 `gradeOf(acc)` 重算评级，脏数据回写 IndexedDB。
  - `ui/src/rks.ts` `gradeOf()` 满分返回 `'φ'`（原来返回 `'phi'`，设计稿只认 `'φ'`，导致选曲页显示英文 "phi"）。
  - 顺带修了 `score` 的浮点：核心分数是 `acc * 1000000` 浮点算的，`play-host` 里 `Math.round`，
    结算页 `NEW BEST` 不再出现 `198766.44736842104` 这种数字；`best` 改为由 `main.ts`
    在写分**之前**取旧最高分传入（否则刷新后自己跟自己比，增量恒为 0）。

### 3.2 设置页「打击测试区」重做（新增 `ui/src/hit-test.ts`）

- 原来是自己画一块 canvas 让人手点（`ui/src/calibration.ts`，**已删除**）。
- 现在复用设计稿自带结构：`#set-hit-test-area > #set-note-preview`（蓝键 `.set-note-bar`）+ `.set-judge-line`（黄线）。
  - 蓝键从上方掉下来（`FALL_MS=900`、`GAP_MS=320`，`fallPx = max(140, innerHeight*0.34)`），
    落地帧底边精确贴黄线（`landing = lineRect.top - noteRect.bottom`）。
  - **落到黄线自动打击**：闪一下（`.hit` 用独立 `scale` 属性 + `transform-origin: 50% 100%`，往上弹，不会扎进线下面），
    并播放材质包里的 `click.ogg`。
  - **跟着节拍点右侧可采样延迟**：`HIT_WINDOW_MS=260` 内算一次 delta，`MAX_SAMPLES=40`，顶部条显示「平均延迟 / 采样 / 清空 / 应用」。
  - **只在「设置 → 游玩」tab 在跑**：`main.ts` 的 `syncHitTest()` 由 `ui.onViewChange` + `ui.onSettingsTab` 驱动。
- 音效必须来自材质包（玩家要求），所以由 `main.ts` 注入 `playSound`：`loadPackHitSound()` → `getPackSounds()` 取 `click ?? hit ?? flick`。
- `ui/public/audio/calibration.ogg`（115 KB）已删除，并从 `assets.ts` 的预缓存清单里去掉。

### 3.3 自定义材质包（新增 `ui/src/pack.ts`）

- MOD 页新增一张卡：`#pack-status` + 隐藏的 `#pack-file` + `#btn-pack-import` + `#btn-pack-reset`。
- 流程：`importCustomPack(file)` → `inspectPack()` 校验（能打开的 zip，且至少一张音符贴图或一个音效，否则报
  「这个压缩包里没有音符贴图或音效，不是 PhiPlay 材质包」）→ 存 IndexedDB `profile` 表（`resourcePackBlob` / `resourcePackName`）。
- 开局时 `main.ts` `startPlay()` 用 `resolvePack()` 拿到最终字节，走 `PlayOptions.resourcePack` 直接交给核心
  `setResourcePack`（不再让核心自己 fetch URL，也顺带解决了首帧资源重复下载）。
- `getPackSounds()` 把包内音频解成 blob URL 缓存（换包时 revoke），供设置页试听用。

### 3.4 暂停键：只保留核心画布那个

- 玩家原话：「暂停按钮用 phiplay 的别用 ui 设计的」。
- 之前是宿主页画了个 `.phiplay-hud-pause`（44px，左上 18px），和核心 canvas 左上角自绘的暂停图标**重叠**。
- 现在：`ui/src/play-host.ts` 不再创建宿主按钮（DOM 里 `.phiplay-hud-pause` 0 个）；
  `app.css` 里那段样式删掉只留注释。
- 核心那个图标**原本只是画出来的、点了没反应**，所以补了命中判定（`engine/src/index.ts`）：
  - `const pauseButtonHit = { x: 0, y: 0, r: 0 };`，`drawPauseButton()` 每帧从 `ctxfg.getTransform()` 记下圆心与半径
    （半径 = 图标半宽 + 0.35 倍图标宽，手小屏也好点）。
  - `hitPauseButton(x, y)`：命中圆内则 `emitter.eq('play')` → `mainPause()`、`emitter.eq('pause')` → `mainPlay()`，返回 true。
  - 在 `interact.setMouseEvent.mousedownCallback` 与 `interact.setTouchEvent.touchstartCallback` 里**最先**判断，
    命中就 `return` / `continue`，避免同一下被当成判定输入。
- 宿主联动不用额外做：`rpcBridge.ts` 的 `publishState()` 每 100ms 轮询，`playing → paused` 会 `postBridgeEvent('paused')`，
  `play-host.ts` 收到就 `setPaused(true)` 弹出模糊 + 三键面板。
- ⚠️ 注意：核心页（`/`）**没有**被 `?embedded` 打开，所以核心自带 DOM 暂停键（`#btn-pause`，在 `.board__bar` 里）
  在核心页仍然存在；embedded 时 `.board__bar` 由 `engine/public/brand.css` 整条隐藏。

### 3.5 UI 细节

| 需求 | 落点 |
| --- | --- |
| rks 移到头像**下方** | `ui/index.html` 头像 + rks 包进 `.up-avatar-col`；`app.css` 收掉 `.up-stats-col`（头衔本来就隐藏） |
| 结算成绩图标太小 | `design.css` `#res-grade-stamp` `13vh → 19vh`；补 `#res-grade-stamp .grade-svg` 规则（实际渲染的是 `<img>`）；`app.css` `margin-right: 3vh` + 分数 `clamp(40px, 5.4vw, 84px)`，否则会被斜切卡片切掉一角 |
| 滑块 thumb 100% 探出轨道 | `design-ui.js` `updateSettingSlider()` 里 `left: calc(pct% + (0.5 - pct/100) * 2.5vh)`；并对 `.set-track` 的 `data-val` 做一次初始化（HTML 里写死的 `left:100%` 会溢出） |
| 选曲页黑色太透（玩家口语 "wdf"） | `app.css` `.song-left-backdrop → 0.42`、`.score-bar → 0.58`、`.mod-tab → 0.54`（回设计稿原值） |
| 音符还是大 | `main.ts` `noteScale = (notesize || 1) * 0.07`（核心允许 0.05~0.25） |
| 标题页点击没声音 | `main.ts` `bindTitleTouchSound()`：capture 阶段监听 `pointerdown`，命中 `#btn-agree-accept` 或 `#view-studio/#view-warning/#view-title` 时播 `ui-touch-start`（源是 `TouchToStart0.wav`，已压成 ogg 993 KB） |
| loading 前就开始放音乐、随后又被停 | `design-ui.js` `runSceneLoading()` 开头调 `state.loadingCb`（新钩子），`main.ts` 里 `ui.onLoading(() => silenceUi())` |
| loading 背景和演奏背景对不上 | `finishChartLoading()` 不再 `translateX(115vw)` 整块滑走，改成加 `to-play` 类：只滑文字/曲绘/credits，`#cl-curtain` 淡出；同时 `play-host` 在 iframe 后垫一层 `.phiplay-player-cover`（与 `#cl-curtain` 同参数：`blur(22px) brightness(.32) scale(1.12)`），核心出第一帧再淡出 |

---

### 3.6 第二轮（改名 biligros 与大批修复，未提交、未真机验证）

- 改名：UI/核心页标题、标题页、manifest 等文案改为 `biligros`。
- 光晕：`design-ui.js` 粒子去掉半屏巨型光晕，整体透明度提高。
- 标题页点击重播：`audio.ts` 重写，标题/章节/结算 BGM 各自独立（`enterView`/`silenceUi`），`main.ts` 的 `unlock` 在点击进章节时不再拉起标题 BGM；loading 结束后才触发新界面音乐。
- 预览循环：`SongPreview` 切歌与单曲循环尾部都是交叉淡入淡出。
- 延迟校准：`hit-test.ts` 重写为画布，无采样/应用按钮，循环播放 `calibration.ogg`（2s，第三拍 1.0s），贴图/特效/粒子/打击音取自当前材质包（`pack.ts: getPackCalibrationAssets`），大小随按键缩放。
- 按键缩放：核心 `automaticNoteScale` 不再二次乘屏宽；UI 传 `notesize*0.1`（核心 0.1 = Phigros 标准 13.175% 屏宽）。**待真机确认 1.0x 是否合适**，不合适只调 `main.ts` 的系数。
- 归档异步竞态：`loadRpcArchive` 等所有 pick 完成后才返回；RPC 显式设置的 offset/scale/dim 不再被 info.csv 覆盖；`createArchive` 支持 `diff` 选多难度。
- 多章节：选曲页只显示当前章节谱面；导入进当前章节；章节管理支持新建/重命名/删除；刷新后保持当前章节与背景。
- 选曲页：全屏滚轮、透明度对齐、评级用 SVG（AP.svg 等）；设置页加全屏开关；用户信息 rks 在头像右下；MOD 卡片阶梯斜度；结算分数缩小。
- 构建注意：沙箱里 `npm run build` 会 EPERM，需在沙箱外运行。

## 4. 怎么构建 / 怎么验

```powershell
cd G:\h5-project\phiplay

# 全量构建：转换器 → 引擎 → UI → 组装 deploy/
npm run build

# 契约测试（35 条）
npm test

# 本地预览（deploy/ 组装结果，等价线上结构）
node scripts/serve.mjs deploy 5191
# 浏览器开 http://127.0.0.1:5191/play/
```

- **顺序不能乱**：`engine` 通过 `node_modules/@sim-phi/extends`（junction）指向 `chart-converter`，
  改完转换器必须先重建它，否则引擎拿到旧 `dist`。`npm run build` 已经按顺序串好。
- `npm --prefix ui run build` 自带 `tsc --noEmit`，**改完 UI 一定要跑一次**（vite 不做类型检查）。
- 部署：`git push` 到 `main`，`.github/workflows/deploy-pages.yml` 会装依赖 → 构建 → 跑测试 → 上传 `deploy/`。
  实测推送后约 60~90 秒 Pages 生效；本次验证方式：抓 `play/index.html` 里的 `assets/index-*.js` 哈希，
  确认线上哈希与本地 `ui/dist` 一致，再 `GET` 该 js 并 grep 新特性字符串（如 `set-hit-mean`）。

### 4.1 Playwright 回归脚本要点（这次踩过的坑，直接抄）

```js
// 过开屏（顺序：协议 → 警告 → 标题）
const agree = document.getElementById('agreement-overlay');
if (agree?.classList.contains('open')) document.getElementById('btn-agree-accept').click();
else window.PhigrosUI.skipIntro();
// 章节 → 选曲：.chapter-card .ch-play-btn / .song-row → #btn-start-play
// 设置：#btn-chap-settings → .set-tab[data-tab="mod"|"play"]
// 演奏中暂停：必须往 **主画布** 派发事件，主画布没有 id，要按尺寸找
const doc = document.querySelector('.phiplay-player-frame').contentDocument;
const canvas = [...doc.querySelectorAll('canvas')].find(c => c.width >= 800);
const r = canvas.getBoundingClientRect();
canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: r.left + 32, clientY: r.top + 38 }));
// 然后等 0.9s，看 .phiplay-player-overlay 是否带上 is-paused
```

- 同文档里还有两个 canvas：`#cover-preview`（400x225）、`#practice-track`（300x72），别选错。
- Playwright 截图/上传**只能落在** `C:\Users\Administrator\.dsh\profiles\desktop\`（写 `G:\...` 会被拒：
  「outside allowed roots」）。
- 带 `bg.mp4` 的谱面（如《甜甜饕餮糖糖》）从点击开始到核心 `is-ready` 要约 **12 秒**（`chartVideo preload`），
  不带视频的约 4 秒。写等待别只等 3 秒就判定失败。
- 每次本地验证换 `?v=N` 绕缓存。
- 想给「打字机」截图（掉落中途），可以临时 `window.requestAnimationFrame = () => 0` 冻结再手动写 `transform`。

---

## 5. 核心 ↔ UI 接口（改任何一边都要看这里）

- 消息命名空间 `twphigros`，三种 `type`：`request` / `response` / `event`；`id` 自增配对。
- **操作**（`engine/src/rpcBridge.ts` `RPC_OPERATIONS`，共 35 个）：
  `create / createArchive / setResourcePack / resetData / play / show / hide / setTransparent / setPointerPassThrough /
  setNoteScale / dumpJudge / autoNoteScale / setPlayMode / setRenderScale / setFlip / capture / setBackgroundVisible /
  setBackgroundImage / setBackgroundDim / setChartOffset / setMusicVolume / setSoundVolume / setParameter / setFontUrl /
  getResult / setting / pause / resume / togglePause / practiceOpen / practiceSetRange / practicePreview / practiceStart /
  practiceExit / end / destroy`
- **事件**：`state`（`uncreated | ready | playing | paused | ended | destroyed`）、`progress`（每 100ms telemetry）、`ended`（带 result）。
- UI 侧只用了其中一部分：`ui/src/play-host.ts` 的 `applySettings()` 会依次调
  `setPlayMode → setResourcePack → setChartOffset → setNoteScale → setBackgroundDim → setMusicVolume → setSoundVolume`。
- 宿主地址推断：`inferEngineBase()` 判断路径是 `/play/` 则用 `../`，否则用 `./engine/`。
- iframe src 带 `?embedded=1&parentOrigin=...`；`embedded` 时核心把 `body` 加 `.embedded`（隐藏 appbar/card/footer/panel/board__bar/status），
  并且**跳过** `loadResource`（素材由 `setResourcePack` 注入）。

---

## 6. 数据结构（存档）

- **IndexedDB**：库名 `phiplay`，版本 1，`ui/src/storage.ts`
  - `charts`（keyPath `id`）：谱面元数据 + `cover`（dataURL）+ `file`（Blob）+ `diffs` + `chapterId?` + `musicName?` + `previewStart/End?`
  - `scores`（keyPath `[chartId, diff]`）：`score / acc(0~100 百分数) / grade / combo / ts / level`
  - `profile`（keyPath `key`）：`name / avatar / offset / settings / resourcePackBlob / resourcePackName …`
- **localStorage**：`phi_agreed_v1`（用户协议只弹一次）
- **CacheStorage**：`phiplay-assets-v1`（`ui/src/assets.ts` 的 `STATIC_ASSETS`：9 个界面音效 + 头像 + 字体 + 默认材质包 + 7 张评级图）。
  首次进站 `warmCache()` 预热，之后 `assetUrl()` 缓存优先并转 blob URL。

---

## 7. 已知问题 / 设计取舍（别当成 bug 又“修”回去）

1. **结算卡片本来往右出血 18px**：`view-result` 的右列是斜切卡片，设计稿就是让它出画的。成绩图标是靠
   `19vh + margin-right:3vh + 分数缩到 5.4vw` 才完整露出来的，**不要再单独放大图标**。
2. **设置页四条滑块宽度不一致**：`.set-item` 是 flex，右侧数值文字宽（`1.00x` / `54%` / `100%`）不同，轨道长度就不同。
   设计稿原样如此，不是回归。
3. **设置页打击区的黄线是绝对定位在 44vw 右栏底部的**，改 `.set-play-right` 的 `padding-bottom: 22vh` 会影响落点
   （落点是每帧 `measure()` 现算的，改布局后自动跟随，但 `fallPx` 固定 0.34 屏高，太高的小屏可能视觉偏快）。
4. **`#chart-loading` 的 `z-index`(850) 比播放层(9000) 低**，所以「无缝衔接」实际靠的是「核心首帧淡入盖住加载页」+
   「curtain 与 `.phiplay-player-cover` 同参数」两层，别再给加载页调高 z-index。
5. **核心页（`/`）不能用 `?embedded` 之外的路径假设**：核心页自己还有 `#btn-pause` DOM 按钮和 `.board__bar`。
6. **favicon 404**：`/favicon.ico` 没放，控制台会有一条无害 404（线上是站点根，不是 `/play/` 下）。
7. `calibration.ogg` 已删除：设置页试听音效改从材质包取 `click.ogg`，**不要再加回**独立校准音。

---

## 8. 待办（按优先级）

- **P0**：真机（手机横屏）验证一遍「打击区掉落 / 材质包导入 / 暂停键」；`noteScale 0.07` 在手机上是否偏小。
- **P0**：`README.md` 的「当前状态 / 路线图」还停在 12-04 之前的描述，需要同步本文的结论。
- **P1**：enchanted love 开场「圆点与直线之间的缝隙」——引擎侧渲染/缓动与 phire 仍有差异（历史遗留，
  参考 `参考\phire-main` 的 `pec.rs` 与 `core/note.rs`）。
- **P1**：移动端适配（横屏锁定、安全区、多点触控、音频手势解锁、性能档）。
- **P1**：`chartVideo preload` 慢（12s）——考虑预加载/降级。
- **P2**：谱面分享链接、成绩卡、Phira 谱面市场对接、B 站侧登录/分享。

---

## 9. 本机环境与工具坑

- 开发机：Windows，PowerShell。项目根 `G:\h5-project\phiplay`（会话工作目录是 `G:\tw-codes`，注意别搞混）。
- `npm` 在 pwsh 里**不要**用 `Start-Process -FilePath npm`（报「%1 不是有效的 Win32 应用程序」），
  用 `cmd /c "npm run build 2>&1"`；`node -e` 里带引号的 JS 在 pwsh 下会被解析坏，改成写 `.mjs/.cjs` 文件再跑。
- `cd` 进子目录后，.NET 的 `[System.IO.File]::ReadAllBytes('相对路径')` 会按**会话工作目录**解析，
  必须用 `Resolve-Path` 或绝对路径。
- `git push` 大文件要 `git -c http.version=HTTP/1.1 push`（否则容易卡）。
- 一次 `npm run build` 会改 `engine/src/buildInfo.ts`（构建时间戳），提交时属于正常改动。

---

## 10. 素材与许可（简）

- 引擎衍生自 **sim-phi**（`lchzh3473`），转换器衍生自 **@sim-phi/extends**，两者 **GPL-3.0-only**；
  本仓库同样是 GPL-3.0-only，分发时必须保留 `LICENSE.txt` 与来源说明（见 [NOTICE.md](NOTICE.md)）。
- 判定 / 线速语义对照 **phire / prpr**（Phira 开源实现）核对，仅行为对照，未复制代码。
- 不内置任何 Phigros 官方曲目 / 曲绘 / 皮肤素材；材质包默认包来自 `PhiPack.zip`，评级图与界面音效来自
  `美术资源/`（WAV → OGG，16.9 MB → 1.45 MB）。

## 2026-12-05 本轮：暂停/加载/选曲页/开发者模式（提交 `8befa68`）

### 暂停链路（此前完全没接通）
- 现象：点暂停后谱面与音乐在面板后面继续跑；`#pause-overlay` 被 iframe 完全盖住。
- 根因 1：`ui/src/design-ui.js` 的 `togglePause()` 只切 DOM，从不通知核心。
- 根因 2：`#pause-overlay` 是 `#view-play` 子元素、`z-index: 500`，而宿主播放层 `.phiplay-player-overlay` 是 body 下 fixed、`z-index: 9000`。
- 修法：
  - `ui/src/design.css` `#pause-overlay { z-index: 9500 }`；
  - `ui/src/design-ui.js` 抽出 `applyPauseUI(open)`，打开时 `document.body.append(overlay)`；`togglePause` = `applyPauseUI` + `state.pauseCb(open)`；`#btn-pause-quit` 先 `state.quitCb()` 再切视图；
  - `ui/src/play-host.ts` 删掉自绘的 `.phiplay-pause`（第二套面板），新增 `PlayOptions.onPauseState`，核心画布暂停键按下时把 UI 面板同步出来；
  - `ui/src/main.ts` 接 `ui.onPause` / `ui.onQuit` / `onPauseState → ui.syncPaused`。
- 顺带把暂停界面按原版收敛：`#pause-overlay` 只留 `rgba(0,0,0,.22)` + `blur(16px)`，`.pause-band` 去底色，`.pause-btn` 96px、svg 76px。

### 加载页
- `minLoadingMs` 1950 → 2680，并加 `minimumLoadingDone` / `revealPending` 双闸：核心加载完自己就会 `state:playing`，早先 `revealFrame()` 被事件提前触发，最短展示形同虚设。
- `#cl-credits` 加 `skewX(var(--slant))` + 左侧细边框，谱师/画师跟曲绘一起斜切（对齐 p3）。
- 背景预模糊：`preblurCover(url)`（320px 小图 + `blur(14px)` → jpeg 0.74，按 url 缓存），选曲页 `setBgStatic` 与加载页 `#cl-curtain` 都吃缓存图，`.bg-layer` 的实时 `blur(24px)` 降到 10px。

### 选曲页
- `.focus-dark-bg` 阴影改扩散（`0 0 34px 6px` + `0 12px 52px 10px`），原来 `0 8px 26px` 在矮斜切块上被压成硬边。
- 选中卡与加载页上移：`#song-highlight-fixed` `42vh → 38vh`。
- 分数整数 + 7 位补零（`String(Math.round(score)).padStart(7,'0')`），`normalizeStoredScores()` 顺手把旧存档里的浮点分数取整回写。
- `.score-grade` 放大到 6vh；底面加深（`.song-left-backdrop .44` / `.score-bar .62` / `.mod-tab .52`）。
- 「操作」按钮接真实功能：删除 / 清除本曲成绩 / 移动到其它章节（顺序轮换），弹窗里显示当前最佳成绩。

### 其它
- 结算：Auto Play 与练习模式标 `AUTO PLAY · 本局不计入成绩`（`data.unranked`），本来就没写库，只是以前不提示；删掉「模拟结算」按钮与 `renderPlayPlaceholder` 残稿。
- 开发者模式：`?dev=1` 或 1.2s 内连点五次右上头像；面板可调 UI 缩放 / 粒子大小 / 粒子扩散，并给核心开 `debug.hud`；参数存 `localStorage['biligros-dev-params']`。
- 打击粒子减半：`HIT_PARTICLE_SIZE 3.2 → 1.6`、`HIT_PARTICLE_SPREAD 1.1 → 0.55`，`hit-test.ts` 同步 `1.6`。
- 打谱界面字体：`applySettings()` 里补 `setFontUrl({ url: './fonts/Phigros.woff2' })`。
- 开屏三段（工作室/警告/点击开始）去掉多余点击音效。
- MOD 卡片统一 `width: 100%`，删掉原来让右边缘缩成台阶的 `nth-child` 负 margin。
- 账号页：`.set-acc-card` `37vh → 28vh`；`编辑` 按钮没字是 `.set-acc-header span`（后代选择器）把按钮里的 span 刷成白字，改 `> span` 并给 `.set-edit-btn span` 黑色。
- 结算音乐去掉淡入：`LoopedBgm.play(name, loop, fadeInMs)` 支持 0 时长，`enterView('result')` 用 `ui-result` 立即满音量。

### 验收
本地与线上同 bundle（`index-DQ8LOVKs.js` / `index-qMTIRbxk.css`），`npm test` 35 pass。
校准试听：`calibration.ogg` 实测 2.003s、强拍在 0.00/0.50/1.00/1.85s，第三拍常量 1.000s 与音频一致。


## 2026-12-05 第二轮：扫描线 WebGL、暂停倒计时、章节管理弹窗（提交 `0402e52`）

### 扫描线（课题模式背景）
- 从 canvas2D 程序化复刻改为**离屏 WebGL**：`initTriGridGL()` 建 program + 全屏 quad + 纹理，
  素材 `ui/public/img/TriGridBase.png`（96,274 B），uniform 为 `u_tex / u_time / u_res`，
  纹理走 `REPEAT` + mipmap，离屏分辨率上限 1440px，`stepScanlines()` 只做 blit。
- 开关：`localStorage['biligros-challenge']`（设置 → 其他 → 解锁课题模式），开启后
  `body.challenge-mode` + `#bg-particles.is-scan`，标题字发光与扫描线叠层才生效。
- **注意授权**：`TriGridBase.png` 来自 <https://qaqfei.github.io/phisler/> 的 trigrid 预览素材，
  如果要对外正式分发，建议自己重画一张同风格底图替换（形状是球面径向透视的三角格）。

### 暂停 / 恢复
- 恢复不再是直接续播，而是 **3-2-1 倒计时**（`.phiplay-countdown` / `__num`，见 `ui/src/play-host.ts`）。
- 暂停态画面用 `filter` 过渡代替整块色块：`.phiplay-player-overlay.is-paused` 模糊 14px + 亮度 0.45，
  `.is-resuming` 期间先清晰 0.56 再平滑回正常（`ui/src/app.css`）。

### 加载过渡
- overlay 先挂 `is-wiping`，等 `#cl-curtain` 约 820ms 擦满屏幕后切 `is-cover-ready` 承接背景，
  避免加载动画退出时闪黑；`exitLoading()` / `revealLiveCanvas()` 由 `playRequested` /
  `loadingExited` / `minimumLoadingDone` 三个状态位驱动。

### 章节与谱面管理
- `ui/src/menu.ts` 里所有 `window.prompt` / `window.confirm` 换成项目自绘的异步
  `promptText()` / `phiConfirm()`（可 await，返回值语义不变），因为原生弹窗在 iframe / 移动端表现不一致。

### 背景模糊
- `engine/src/utils/ImageTools.ts` `imgBlur()`：降采样 720 → **540**，模糊半径
  `max(8, min(w,h)*0.05)` → `max(22, min(w,h)*0.14)`，让演奏背景与 UI 侧的预模糊观感一致。

### 曲绘清晰度
- `ui/src/chart-import.ts` `makeCover()`：`max` 512 → **1024**、quality 0.86 → 0.92；
  新增 `regenerateCover(file: Blob)` + `StoredChart.coverW` 标记，`upgradeLegacyCovers()` 在
  `refreshAll()` 建 UI 之前 await 完成，老谱面会自动重抽一次高清曲绘。

### 验收
- `npm run build` 通过；`npm test` **35 pass / 0 fail**。
- 线上与本地同 bundle：`https://hypixice.github.io/phi-play/play/index.html` 引用
  `assets/index-CKLEomzx.js` + `assets/index-CVRZdED_.css`，与 `ui/dist/assets` 同名同尺寸。
- 本轮仍未做真机听感验证（标题曲渐强 / 8s 入场 / 结算音乐不淡入），需要在浏览器里实际听。
