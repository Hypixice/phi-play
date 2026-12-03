# PhiPlay · 纯 H5 的 Phigros 谱面播放器

把原本寄生在 TurboWarp/Scratch 里的 Phigros 谱面播放引擎，重做成直接跑在浏览器里的 Web 应用：
打开链接 → 上传/打开谱面 → 直接开打。目标场景是 B 站 Toy 内嵌 H5。

> 仓库名：**`phiplay`**（产品名 PhiPlay）。本目录从 `G:\tw-codes\twphigros\参考` 迁出的独立工程，
> 上游为 [sim-phi](https://github.com/sim-phi) 与 [sim-phi/extends](https://github.com/sim-phi/extends)，GPL-3.0-only。

## 目录结构

```
phiplay/
├─ engine/              引擎（原 sim-phi-main）：TS + Vite，渲染/判定/皮肤/噪域全部在这
│  ├─ src/index.ts      主渲染循环、判定、UI（~5.7k 行）
│  ├─ src/core.ts       谱面模型、floor 积分、判定线
│  ├─ src/rpcBridge.ts  宿主桥（唯一与 Tw 耦合的文件，H5 里可降级为 no-op）
│  ├─ src/utils/        chart 解析、reader（pez/zip）、gif 录制、noisefx 等
│  ├─ dist/             构建产物（现成可静态托管）
│  └─ tests/            reader-route 测试
├─ chart-converter/     谱面转换器（原 re/extends-main，包名 @sim-phi/extends）
│  └─ src/pec/          RPE / PGS(官谱) / PEC / RPE-Next → 统一 JSON
├─ scripts/serve.mjs    本地静态服务器（dev 用）
└─ docs/MIGRATION.md    从 TurboWarp 解耦的清单与步骤
```

## 快速开始

```powershell
# 首次安装（两个子包分别装，engine 会按 file: 依赖链接 chart-converter）
npm run install:all

# 构建：先转换器、后引擎（根目录一条命令搞定）
npm run build

# 本地预览
npm run serve
# 浏览器打开 http://127.0.0.1:5188/index.html
```

上游是 fork 关系：`engine` 源自 `lchzh3473/sim-phi`，`chart-converter` 源自 `@sim-phi/extends`，
两个上游在 `main` 历史里合并为当前单仓库布局。

依赖关系：`engine` 通过 `node_modules/@sim-phi/extends`（junction）指向 `../chart-converter`，
所以**改完转换器必须重建它**，否则 engine 里拿到的还是旧 `dist/index.js`。

## 当前状态（2026-12-03）

- ✅ 已迁出并独立构建通过：`Build stamp: 2026-12-03 19:47 #... (48 source files)`
- ✅ `engine/dist` 用静态服务器可直接跑通：页面加载、canvas、上传、播放按钮全在，console **0 error**
- ✅ 引擎侧与 Scratch **零耦合**：`src` 全量 grep `Scratch.` / `runtime.` 0 命中；宿主通信仅在 `rpcBridge.ts`（`postMessage` 命名空间 `twphigros`）与 `index.ts` 6 处调用点
- ✅ 已上线 GitHub Pages：<https://hypixice.github.io/phi-play/>（`main` 推送即自动构建 + 35 项契约测试 + 部署）
- ✅ 门户页品牌化：`public/index.html` + `public/brand.css`，基于 **MDUI 2（Material Design 3）** 设计令牌与 `<mdui-button>` 组件（中文化参数面板、MD3 开关/填充输入框），署名按要求保留在 `.info` 与页脚
- ✅ 支持上传皮肤资源包（`info.yml` + click/drag/flick/hold(.png) + `hit_fx.png`，打击音效可选），入口在首页「上传资源包」
- ✅ 打击特效缩放修复：按**单帧**宽度归一化到 `8080 × hitFxScale`，屏幕尺寸统一为 `2.2 ×` 音符宽度（此前占位图只有 0.4 倍、真资源包又可能糊屏）
- ⏳ 待做：剥离 `rpcBridge` 的父窗口依赖、本地设置面板（渲染清晰度/谱面延时/音量）、`?chart=<url>` 直接开谱、移动端适配、分享/市场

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
