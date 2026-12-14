# GameDev Agent Workspace · AI 游戏开发工作空间

<div align="center">

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Hot Zone](https://img.shields.io/badge/Hot_Skills-27%20%2F%2030_Cap-emerald.svg)](#-核心架构一主热区--双冷库)
[![Cold Vaults](https://img.shields.io/badge/Cold_Vaults-79_%2B_35_Skills-cyan.svg)](#-核心架构一主热区--双冷库)
[![Zero Context Bloat](https://img.shields.io/badge/Idle_Context_Cost-Zero_Bloat-orange.svg)](#-为什么需要这个工作空间)
[![Showcase](https://img.shields.io/badge/Showcase-3D_Hanzi_Delta_%28302KB%29-purple.svg)](#-实战案例汉字三角洲代号造字突围-3d)

<p align="center">
  <b>一个人、不写传统模板代码，用「知识转博弈规则 × 专业游戏手感 × 热冷分层技能编排」打造真好玩的游戏</b><br>
  融合社区专业游戏工程体系（<code>awesome-gamedev</code>）与港大知识游戏套件（<code>HKUDS/Game-Anything</code>），<br>
  内置<b>反“伪游戏化”五票否决</b>、<b>六维防呆验收</b>与<b>三通道一键发布</b>，打开文件夹即可向 AI 发起创作。
</p>

[💡 为什么做这个工作空间](#-为什么需要这个工作空间) • [🏗️ 核心架构：热区 + 双冷库](#-核心架构一主热区--双冷库) • [🛡️ 知识转博弈工作流](#️-知识转博弈四步工作流) • [🎮 实战案例：汉字三角洲 3D](#-实战案例汉字三角洲代号造字突围-3d) • [🚀 快速开箱上手](#-快速开箱上手) • [☁️ 多端部署通道](#️-多端部署与上线分流) • [English](#english-summary)

</div>

---

## 💡 为什么需要这个工作空间？

用通用 AI 做游戏（尤其是**教学、科普、思维训练类知识游戏**）时，最常踩中两个死穴：

1. **玩法退化成“伪游戏化”**：你让 AI 做个识字或科普游戏，它往往交给你一个「走两步弹一道选择题、答对加积分发勋章」的套壳做题软件——孩子玩两分钟就腻；
2. **技能塞多导致上下文爆炸**：把上百个引擎、关卡、美术、音频、部署技能全丢进同一个上下文里，AI 触发全乱、注意力稀释，写出来的代码反而更碎。

**`gamedev-agent-workspace`** 用一套工程化的本地工作空间结构同时解决这两个问题：
- **先立规则再写代码**：用 `knowledge-game-craft` 把知识规律转译成可博弈的风险、误区诱饵与即时反馈，**过五票否决红线**才准开工；
- **一主热区 + 双冷库分层**：27 个高频技能常驻热区（脚本锁死上限 `≤ 30`），110+ 重型引擎与风格原型沉淀在双冷库，**平时 0 上下文占用**，用到时由总路由按路径精确直读。

---

## 🏗️ 核心架构：一主热区 + 双冷库

```text
gamedev-agent-workspace/
├── AGENTS.md                  # Layer 0：智能体唯一核心准则（≤80行，零口令路由索引 + 工程铁律）
├── Agent.md                   # 制作人 × 玩法架构师全景手册（双引擎图谱与研发 SOP）
├── DEPLOY.md                  # 第三方自注册、部署与开箱体检指南
├── .agents/
│   ├── ROUTING.md             # Layer 1：四大游戏赛道、六大技能槽位与冷热准入闸门细则
│   ├── scripts/
│   │   └── check-skills.ps1   # 自动化防膨胀校验（热区≤30 / frontmatter / 零盘符 / 零断链）
│   └── skills/                # 🔥 热区（27 个高频技能，硬上限 ≤ 30）
├── 技能库/                    # 🧊 双冷库（平时 0 常驻上下文开销，按需直读）
│   ├── awesome-gamedev/       #    冷库 A：79 个专业游戏研发技能（Godot/Unity/Unreal/玩法/发布）
│   └── game-anything/         #    冷库 B：港大 Game-Anything（35 角色技能 + 风格包 + 原型 + ga 验证）
├── 游戏项目/                  # 🎮 游戏源码工程（含《汉字三角洲》2D 原型 + 3D 正式版）
└── 交付物/                    # 📦 独立可运行的纯净交付包（离线即玩 / 一键上传）
```

### 🔥 热区技能清单（27 / 30 上限）

| 能力分组 | 数量 | 包含技能 | 职责说明 |
|---|---|---|---|
| **总调度与融合中枢** | 2 | `router`、`knowledge-game-craft` | 赛道静默分流、双冷库按需直读、五票否决与知识转博弈中枢 |
| **多端部署出口** | 3 | `toy`、`qoder-sites-deploy`、`cos-deploy` | B站 Toy 挂链上线、原生 HTTPS + 后端站点、静态大包托管 |
| **Web / 3D 引擎栈** | 6 | `phaser-core`、`phaser-arcade-physics`、`pixijs-rendering`、`threejs-scene-setup`、`threejs-gltf-loading`、`threejs-materials-lighting` | 覆盖 2D 物理、高性能渲染与 WebGL 3D 靶场/场景搭建 |
| **游戏工学与爽感** | 10 | `create-game-assets`、`game-feel`、`game-ui-ux`、`input-systems`、`save-systems`、`audio-design`、`level-design`、`procedural-gen`、`performance-optimization`、`dialogue-systems` | 震屏顿帧、Web Audio 音效、跨端触控/键鼠输入、存档、关卡曲线与对话分支 |
| **高频玩法骨架** | 4 | `puzzle`、`roguelike`、`card-game`、`tower-defense` | 直接复用成熟成瘾循环，不从零发明玩法 |
| **敏捷研发流程** | 2 | `prototype-fast`、`game-docs` | 快速灰盒原型与 GDD 设计收敛 |

### 🧊 双冷库资产（0 常驻上下文占用）

- **冷库 A（`技能库/awesome-gamedev/` · 79 技能）**：完整收录 `godot/`（16）、`unity/`（9）、`unreal/`（6）、`ebitengine/`、`other-engines/`（Roblox / Pygame / LÖVE / Defold / Bevy 等 12 项）及进阶玩法与 Steam / itch.io 发行工作流。
- **冷库 B（`技能库/game-anything/` · HKUDS MIT 套件）**：完整收录 `skills/`（35 角色技能）、`kits/style-packs/`（风格 Token 配方）、`kits/genre-templates/`（规则原型模板）、`kits/engine-templates/` 及 `ga` CLI / Playwright 自动化验证源码。

---

## 🛡️ 知识转博弈四步工作流

### 第 1 步：先过「五票否决」红线（写第一行代码前）

策划案命中下面任意一条，**立刻推翻重做**，杜绝“套壳答题软件”：

| 否决项 | 典型症状 | 为什么必须否决 |
|---|---|---|
| **1. 消融否决** | 把知识点换成随便编的数字，玩法手感毫无变化 | 说明知识没进入核心规则，只是贴皮 |
| **2. 循环外置** | 知识点只出现在开场弹窗、答对选择题换体力里 | 属于“走两步做道题”，极易玩腻 |
| **3. 纯涨数字** | 只靠点按钮看进度条上涨，没有风险与因果权衡 | 缺乏真正的策略博弈 |
| **4. 电子书面板** | 玩家大部分时间在读大段文字或点表单列表 | 没有操控具象物体并观察世界即时反馈 |
| **5. 无脑通吃** | 一直乱点或只选同一个按钮就能稳定通关 | 没有因“常见知识误区”导致的必然翻车 |

### 第 2 步：三层上头循环 + 知识机制映射
- **误区即诱饵，规律即反转**：把易混知识点做成战区里的诱饵与风险，按错误直觉操作立刻吃亏，掌握规律打出爽快反转；
- **三层循环嵌合**：`100ms` 内响起的 **秒级爽感**（后坐力回正、`trauma²` 震屏、命中顿帧、递增音效） × **分钟级单局博弈** × **跨局图鉴/榜单回头率**。

### 第 3 步：六维防呆验收（交付前必检）
1. **运行与双端零报错**（PC / 平板 / 手机横竖屏无 HUD 遮挡）
2. **30 秒零说明上手**（开局只靠视觉提示完成首次决策）
3. **遮字盲测**（遮掉大段说明文字依然看得懂下一步干嘛）
4. **防一招通吃**（乱点/挂机/单招必败）
5. **知识规则反事实核验**（结果确由知识规律而非运气决定）
6. **一键重开与打包上线**

---

## 🎮 实战案例：《汉字三角洲（代号：造字突围 3D）》v1.4

本仓库内置由该工作空间完整跑通并交付上线的示范项目（源码位于 [`游戏项目/汉字三角洲/`](./游戏项目/汉字三角洲/)，纯净打包位于 [`交付物/汉字三角洲/`](./交付物/汉字三角洲/)）：

- **离线零外链体积**：Three.js r128 + 内联 CC0 步枪/战术直刀 `.glb` 模型，**零外部 CDN、零 CORS**，压缩包仅约 **302 KB**（`308,443` bytes），本地双击 [`启动3D汉字三角洲.bat`](./交付物/汉字三角洲/启动3D汉字三角洲.bat) 即可开玩；
- **把形近偏旁变成搜打撤**：
  - 90m×90m 三区集装箱靶场，真假偏旁混战（如 `衤/礻`、`刀/力`、`氵/冫`、`亻/彳`、`木/禾`）；
  - **真枪感与战术动作**：M4A1 右键开镜、后坐力踢出缓回 + 命中顿帧 + 护盾靶 `Q/2` 切刀滑铲破盾再自动切回步枪补枪；
  - **撤离 + 田字格双遍防乱划**：带零件冲回绿烟大本营拼成汉字后，弹出田字格「描红 + 自主写」两遍手写确认（内置笔数、方向、象限与骨架覆盖校验，防乱划糊弄）；
- **五端实测通过**：PC 键鼠、iPad 横屏、手机横屏、微信扫码竖屏直玩，以及 **B 站 Toy 端内沉浸横屏 + 云存档 + 全站排行榜**（线上试玩：`https://www.bilibili.com/toy/hanzi-delta-3d/index.html`）。

> 本开源仓库中《汉字三角洲》所有默认玩家代号与枪身铭牌均已脱敏为通用代号 `体验官01`，不含任何个人隐私与密钥。

---

## 🚀 快速开箱上手

### 1. 克隆并在你常用的 AI 客户端打开

支持 **Codex / OpenCode / Google Antigravity / WorkBuddy / Claude Code / Cursor** 等所有支持 `AGENTS.md` 与 Agent Skills 规范的工具：

```bash
git clone https://github.com/duzhilei951/gamedev-agent-workspace.git
cd gamedev-agent-workspace
```

### 2. 开箱两步自检（推荐）

1. **结构与防膨胀自检**（确认热区 27/30 技能、双冷库、零断链全部通过）：
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File ./.agents/scripts/check-skills.ps1
   ```
2. **与 AI 握手确认规程加载**（复制下面这句发给 AI）：
   > 请做自我介绍：说明你的定位、核心能力、允许与禁止的边界红线、先问清单以及产物落点。

### 3. 直接用自然语言开始做游戏

无需记忆任何技能名称，直接告诉 AI 你想做什么：
> **“我想做一个帮初中生理解物理电路并联/串联规律的网页互动游戏，不能做成选择题，要真好玩有反馈，做完准备发布到 B 站 Toy。”**

AI 会自动经 `knowledge-game-craft` 完成五票否决与机制映射 → 由 `router` 从热区/冷库按需装配引擎与 `game-feel` → 输出源码到 `./游戏项目/<项目名>/`、打包到 `./交付物/<项目名>/`。

---

## ☁️ 多端部署与上线分流

本仓库**不包含任何个人账号凭据、Cookie 或私有域名**。你可以按需要选择三条发布通道（详细注册与体检命令见 [`DEPLOY.md`](./DEPLOY.md)）：

| 发布场景 | 对应热区技能 | 适用特点 | 凭据管理方式 |
|---|---|---|---|
| **B 站互动小游戏 / 视频挂链** | `toy` | 支持端内横屏、云存档、全站榜单与投稿 BV 号绑定，单包上限 ≤ 1 MB | 本机 `toy` CLI 登录态 |
| **原生 HTTPS 内测 / 需云函数与数据库** | `qoder-sites-deploy` | 原生 `*.qoder.zone` HTTPS，支持权限控制、Edge Functions 与 PostgreSQL | `qoderclicn` 登录态 + 后台 Settings |
| **大体积纯静态托管（> 1 MB）** | `cos-deploy` | 适合资源较丰富的 2D/3D H5 长期静态托管 | 复制 `cos.conf.example` 为本地 `cos.conf`（已 gitignore） |

---

## 🙏 开源致谢与许可边界

- **自研部分（[MIT License](./LICENSE)）**：工作空间架构准则、热区融合与路由规则、校验脚本以及《汉字三角洲 3D》源码与交付包；
- **上游社区开源项目（许可详见 [`THIRD-PARTY.md`](./THIRD-PARTY.md)）**：
  - **[awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills)**（Apache-2.0）：提供冷库 A 专业游戏开发技能体系；
  - **[HKUDS / Game-Anything](https://github.com/HKUDS/Game-Anything)**（MIT）：提供冷库 B 知识游戏规则原型、风格包与六维验证思想；
  - **Three.js / GLTFLoader**（MIT）与内联 CC0 1.0 武器模型。

---

<a name="english-summary"></a>
## 🌐 English Summary

**GameDev Agent Workspace (`gamedev-agent-workspace`)** is a portable, zero-bloat AI agent workspace for designing, building, verifying, and deploying genuinely fun **educational, knowledge-driven, and indie HTML5/3D games**—compatible with Codex, OpenCode, Antigravity, WorkBuddy, Claude Code, and Cursor.

- **Hot Zone + Dual Cold Vault Architecture**: Keeps **27** high-frequency skills active in `.agents/skills/` (strictly capped at `≤ 30` via `.agents/scripts/check-skills.ps1`), while archiving **79** `awesome-gamedev` skills and **35** `HKUDS/Game-Anything` role skills + style packs + genre templates in `技能库/` with **zero idle context overhead**.
- **Anti-"Fake Gamification" Five-Veto Gate** (`knowledge-game-craft`): Rejects disguised quiz apps (ablation, outside-the-loop, number-go-up, reader-panel, and dominant-strategy designs) before coding starts, enforcing rule-driven mechanics and 3-layer game loops (`game-feel` + `audio-design` + genre scaffolds).
- **Included Showcase — *Hanzi Delta 3D* (`v1.4`)**: An offline, zero-CDN (~302 KB) Three.js first-person Chinese radical & handwriting tactical range game verified across PC, tablet, mobile portrait/landscape, and Bilibili Toy SDK.
- **Privacy & License**: Self-authored code and workspace configurations are released under the [MIT License](./LICENSE); upstream third-party assets retain their original licenses in [`THIRD-PARTY.md`](./THIRD-PARTY.md). Zero credentials, API keys, or personal identifiers are included.
