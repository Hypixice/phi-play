# NOTICE

本仓库是以下项目的衍生作品（derivative work），整体遵守 **GPL-3.0-only**：

- 引擎：**sim-phi**（`sim-phi-vite`，https://github.com/sim-phi ，作者 lchzh3473）
- 谱面转换器：**@sim-phi/extends**（https://github.com/sim-phi/extends ，作者 lchzh3473）

修改说明（GPL-3.0 §5）：本仓库在原项目基础上做了大量修改，主要包括
判定与线速语义对齐、官谱（PGS）支持、噪域/位移贴图特效、渲染端 Hold 几何、UI 与宿主桥等，
详见 git 历史与 `docs/MIGRATION.md`。

判定/线速行为参照 **phire / prpr**（Phira）开源实现做语义核对，未复制其代码。

不内置任何 Phigros 官方曲目、曲绘、皮肤素材；所有谱面与资源由用户自行提供。
