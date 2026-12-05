# PhiPlay · 纯 H5 的 Phigros 谱面播放器

把原本寄生在 TurboWarp/Scratch 里的 Phigros 谱面播放引擎，重做成直接跑在浏览器里的 Web 应用：
打开链接 → 上传/打开谱面 → 直接开打。目标场景是 B 站 Toy 内嵌 H5。

> 仓库名：**`phiplay`**（产品名 PhiPlay）。本目录从 `G:\tw-codes\twphigros\参考` 迁出的独立工程，
> 上游为 [sim-phi](https://github.com/sim-phi) 与 [sim-phi/extends](https://github.com/sim-phi/extends)，GPL-3.0-only。

## 目录结构

```
phiplay/
├─ engine/              核心引擎（原 sim-phi-main）：TS + Vite，只负责解析/渲染/判定/播放
│  ├─ src/index.ts      主渲染循环、判定（~5.9k 行）
│  ├─ src/core.ts       谱面模型、floor 积分、判定线
│  ├─ src/rpcBridge.ts  宿主桥：postMessage 命名空间 twphigros（UI 层的唯一接口）
│  ├─ src/utils/        chart 解析、reader（pez/zip）、gif 录制、noisefx 等
│  ├─ dist/             构建产物（被拷贝进 ui/public/engine 后由 UI 托管）
│  └─ tests/            契约测试（reader-route / judgement / capture-flick 等）
├─ ui/                  UI 框架（Vite + TS）：设计稿八大界面、本地存档、rks、谱面导入
│  ├─ src/design.css    设计稿样式
│  ├─ src/design-ui.js  设计稿交互（开屏/章节/选曲/结算/设置），挂 window.PhigrosUI
│  ├─ src/main.ts       桥接：导入 → IndexedDB → 章节/曲库 → 开局 → 结算写分
│  ├─ src/play-host.ts  用 iframe + RPC 挂载核心，UI 不 import 任何引擎代码
│  ├─ src/storage.ts    IndexedDB（charts / scores / profile）
│  ├─ src/rks.ts        rks、挑战值、评级
│  ├─ public/engine/    构建时由 scripts/bundle-ui.mjs 从 engine/dist 拷入（不入库）
│  ├─ public/packs/     默认材质包 phi-default.pack（来自 PhiPack.zip）
│  ├─ public/grades/    结算评级图标（美术资源/成绩/*.svg）
│  └─ public/audio/     界面音效（美术资源/音效/*.wav 压缩为 ogg）
├─ chart-converter/     谱面转换器（原 re/extends-main，包名 @sim-phi/extends）
│  └─ src/pec/          RPE / PGS(官谱) / PEC / RPE-Next → 统一 JSON
├─ ui-design/           设计稿原件（phigros_web_ui (5).html）
├─ scripts/serve.mjs    本地静态服务器（dev 用）
├─ scripts/bundle-ui.mjs 把 engine/dist 拷进 ui/public/engine（仅 dev 用）
├─ scripts/build-pages.mjs 组装 deploy/：根目录是核心页，play/ 是 UI 版
└─ docs/MIGRATION.md    从 TurboWarp 解耦的清单与步骤
```

## 线上结构

| 地址 | 内容 |
| --- | --- |
| `/`（如 `https://hypixice.github.io/phi-play/`） | 核心页：`engine/dist`，最简测试入口 |
| `/play/`（如 `https://hypixice.github.io/phi-play/play/`） | UI 版：`ui/dist`，章节 / 选曲 / 本地存档 / rks |

`npm run build` 依次构建 chart-converter → engine → ui，最后由 `scripts/build-pages.mjs`
组装 `deploy/`（根目录放核心产物、`play/` 放 UI 产物），CI 直接上传 `deploy/`。

**核心 / UI 的边界**：UI 不认识引擎的 DOM，引擎也不认识 UI 的 DOM；两者只通过
`iframe` + `postMessage`（`namespace: 'twphigros'`，`request/response/event` 三种消息）通信。
想换一套 UI（比如换成别的设计稿）只需替换 `ui/`，`engine/` 一行不用改。

## 快速开始

```powershell
# 首次安装（三个子包分别装，engine 会按 file: 依赖链接 chart-converter）
npm run install:all

# 构建：转换器 → 引擎 → 拷贝引擎产物进 UI → UI（根目录一条命令）
npm run build

# 本地预览
npm run serve       # 核心自带页面：http://127.0.0.1:5188/index.html
npm run serve:ui    # 完整 UI：  http://127.0.0.1:5189/index.html
```

上游是 fork 关系：`engine` 源自 `lchzh3473/sim-phi`，`chart-converter` 源自 `@sim-phi/extends`，
两个上游在 `main` 历史里合并为当前单仓库布局。

依赖关系：`engine` 通过 `node_modules/@sim-phi/extends`（junction）指向 `../chart-converter`，
所以**改完转换器必须重建它**，否则 engine 里拿到的还是旧 `dist/index.js`。

## 当前状态（2026-12-05）

- ✅ 核心 / UI 已分离：`engine/` 是纯核心（可单独跑、可被任何宿主用 RPC 驱动），`ui/` 是设计稿 UI 框架（本地导入、IndexedDB 存档、rks、章节/选曲/结算/设置）
- ✅ UI 套入 `ui-design/phigros_web_ui (5).html`：开屏 → 癫痫警告 → 标题 → 章节 → 选曲 → 结算 → 设置，评级图标换成 `美术资源/成绩/*.svg`，界面音效换成 `美术资源/音效/*`（WAV → OGG，16.9MB → 1.45MB）
- ✅ 默认材质包内嵌 `PhiPack.zip`（`ui/public/packs/phi-default.pack`，开局前通过 `setResourcePack` 应用，失败自动回落内置贴图）
- ✅ 本地持久化：谱面文件 + 封面 + 元数据存 IndexedDB，成绩按 `chartId + diff` 存最好记录，rks = 前 19 + 最高 1 / 20
- ✅ 已上线 GitHub Pages：<https://hypixice.github.io/phi-play/>（`main` 推送即自动构建 + 契约测试 + 部署）
- ✅ 引擎侧与 Scratch **零耦合**：`src` 全量 grep `Scratch.` / `runtime.` 0 命中；宿主通信仅在 `rpcBridge.ts`（`postMessage` 命名空间 `twphigros`）
- ✅ 产品名 **biligros**（UI 品牌；仓库仍叫 `phi-play`），门户页品牌化为 MDUI 2（Material Design 3）
- ✅ 课题模式：设置 → 其他 → 解锁后标题页换成 WebGL 扫描线背景（`ui/public/img/TriGridBase.png`）、标题曲 8s 入场 + 闪屏，标题曲进入循环（8s → 2:20）
- ✅ 暂停恢复 3-2-1 倒计时、章节/谱面管理自绘弹窗、自定义材质包（设置 → 游玩）
- ⏳ 待做：enchanted love 开场「圆点与直线之间的缝隙」、移动端适配、分享/谱面市场、把 UI 层也接进 CI
- ⚠️ `ui/public/img/TriGridBase.png` 取自 <https://qaqfei.github.io/phisler/> 的 trigrid 预览素材，正式分发前建议自绘替换

## 上游与许可

- 引擎衍生自 **sim-phi**（`sim-phi-vite`，作者 lchzh3473），转换器衍生自 **@sim-phi/extends**；
- 两者均为 **GPL-3.0-only**，本仓库的修改同样是 GPL-3.0-only：分发时必须保留 `LICENSE.txt`、注明来源与修改；
- 判定与线速语义参照 **phire / prpr**（Phira 相关开源实现）核对，仅作行为对照，未复制其代码；
- 不内置任何 Phigros 官方曲目/曲绘/皮肤素材，谱面与资源由用户自行提供。

## 仓库名

`phiplay`（产品名 PhiPlay）。备选保留：`phihub`（若以后主推谱面市场）、`phicanvas`（技术向）。
注意别用 `phiweb`——GitHub 上已有同名项目 `fossabot/phiweb`，描述就是 "The next-gen Phigros web player"。

## 路线图

1. **P0（1~2 天）**：`rpcBridge` 降级、设置面板本地化、去掉 Tw 打包步骤 → 可分享链接的可玩 demo
2. **P1（2~3 天）**：移动端（横屏锁定、安全区、多点触控、音频手势解锁、性能档）
3. **P2（1~2 周）**：谱面分享链接、成绩卡、Phira 谱面市场对接、B 站侧登录/分享
