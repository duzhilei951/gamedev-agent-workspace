# 游戏开发工作空间 · 专项路由与执行细则（Layer 1 · 按需读取）

> 本文件承载 [AGENTS.md](../AGENTS.md) 之外的高密度研发路由与跨赛道执行规范。智能体仅在命中对应任务信号时按章节读取，不常驻每轮上下文。

---

## 1. 知识类 / 教学类 / 互动趣味游戏路由（核心主力）

当任务涉及科普、学科教学、概念理解、思维/职场训练或“既要有知识又要真好玩”的互动游戏时，**强制走双引擎融合流**：

1. **先过 `knowledge-game-craft`（反皮毛化闸门）**：
   - 先做「知识 → 机制映射表」（规则、操控物体、博弈决策、典型误区翻车后果、世界即时反馈），写入 `./outputs/<项目名>/design.md`；
   - 必须通过五票否决（消融/外置/纯涨数字/电子书面板/无脑通吃），严禁退化成“走两步弹选择题”。
2. **联动 `router` 注入专业游戏趣味性**：
   - **视觉与原型配方**：按需从 `knowledge-game-craft/references/kits-index.md` 锁定 1 套风格包（13 套可选）与 1 种原型模板（31 种可选），直读冷库 B（`./技能库/game-anything/harness/kits/`）配色与结构配方；
   - **爽感与重玩度**：必配 `game-feel`（打击感/震屏/顿帧/粒子）与 `audio-design`（Web Audio 音效变奏），按玩法叠加 `puzzle` / `roguelike` / `card-game` / `tower-defense` / `dialogue-systems`，做足秒级/单局/跨局三层上头循环。
3. **交付前六维自检**：
   - 完成运行零报错、30 秒零说明上手、遮字盲测、防一招通吃、知识规则反事实核验、一键重开检查，结果记入 `./outputs/<项目名>/verify-report.md`。

---

## 2. 网页游戏（HTML5 / WebGL）路由与交付（核心主力）

- **技术栈分流（静默决策，不反问用户）**：
  - **轻量单局 / 像素 / 益智 / 知识互动 / 休闲原型**：原生 HTML5 Canvas + ESModule（零外部重依赖，最易满足 B站 Toy ≤ 1MB 单页要求或单文件交付）。
  - **中重度 2D / 物理 / 多场景状态机**：Phaser 4 或 PixiJS（热区已装 `phaser-*` / `pixijs-rendering`）。
  - **3D 网页游戏 / 空间交互**：Three.js（热区已装 `threejs-*`，控制贴图分辨率与 Draw Call 保证首屏加载速度）。
- **结构与交互基线**：
  - 核心循环（`update`/`render`）与 UI 状态解耦，兼容键鼠与手机触控操作；
  - 内置静音/音量开关、暂停/一键重开及 `localStorage` 版本化存档（如 `saveVersion: 1`）。
- **验收标准**：本地 HTTP 服务或无头浏览器真实启动检查，确认无控制台报错、主循环正常推进、胜负/重开闭环可用后，构建输出至 `./交付物/<项目名>/`。

---

## 3. PC 端游 / 桌面独立游戏路由（向上拓展）

- **引擎与框架分流（通过 `router` 按需直读冷库 A）**：
  - **2D / 轻量 3D 独立游戏**：默认优先 **Godot 4**（冷库 A `./技能库/awesome-gamedev/skills/godot/` 16 个完整技能）；若用户指定 Unity / Unreal / Pygame / Bevy / LÖVE，则直读冷库 A 对应引擎目录。
  - **桌面化打包网页内核**：Tauri / Electron（明确窗口尺寸、快捷键退出、本地存档路径规范，严禁写死盘符）。
- **工程组织约束**：
  - 严格区分 `src/`（脚本与逻辑）、`assets/`（美术/音频/字体/关卡数据）、`build/`（中间产物收敛入 `../../outputs/<项目名>/`）；
  - 存档目录统一使用系统标准应用数据目录或相对 `./save/`，经目标桌面环境启动验真后归档至 `./交付物/<项目名>/`。

---

## 4. 小程序与小游戏（微信 / 抖音 / 轻平台）路由（向上拓展）

- **平台约束优先检查**：
  - **首包体积红线**：微信/抖音小游戏主包通常受限于 4MB，大型美术/音频资源必须规划分包（Subpackage）或远程 CDN 加载策略。
  - **运行沙箱适配**：禁止依赖浏览器独占 DOM API 渲染主画面；统一使用平台 Canvas / 小游戏适配层与官方存储/音频 API。
  - **平台合规与提审**：涉及**上传体验版、提交平台审核、接入广告/内购或登录鉴权**时，必须触发「先问清单」向用户确认 AppID、版本说明与授权凭据。
- **技术栈分流**：轻量 2D → 原生小游戏 Canvas 或 Pixi/Phaser 适配层；跨多端（H5 + 微信小游戏 + 端游）→ Cocos Creator / Godot / LayaAir 导出方案。

---

## 5. 专项技能槽位与跨赛道通用兜底

后续新增游戏技能按六大槽位自动识别调度（**以 `SKILL.md` 的 `name` 与 `description` 为准，零口令静默决策**）：

| 专业槽位 | 典型触发信号 | 后台调度原则 |
|---|---|---|
| **① 知识转译与策划** | 知识游戏化、GDD、核心循环、数值平衡、关卡曲线 | 知识类先过 `knowledge-game-craft`，策划与数值表入 `./outputs/<名>/` |
| **② 美术与视觉** | 风格定调、UI 切图、精灵表、着色器、特效 | 优先复用冷库 B 13 套风格 Token 或热区 `create-game-assets` |
| **③ 音频与爽感演出** | BGM、音效 SFX、打击感震屏、顿帧、转场 | 必联动 `game-feel` + `audio-design`，提供音量分级与静音开关 |
| **④ 引擎与叙事架构** | Canvas/Phaser/Three、端游引擎、对话分支、存档 | 逻辑与渲染分离，核心状态可重开/可复现，配置用 UTF-8 无 BOM |
| **⑤ 测试与防呆验收** | 遮字盲测、防通吃、规则反事实、帧率与内存剖析 | 输出可复现验收报告至 `./outputs/<名>/verify-report.md` |
| **⑥ 构建与多端上架** | 网页部署、B站挂链、端游导出、平台提审 | 纯净包入 `./交付物/<名>/`，正式公网发布/提审前执行先问清单 |

- **过程收敛与台账联动**：新开项目登记 `./项目台账.md` → 源码落 `./游戏项目/<名>/` → 过程稿/报告收敛于 `./outputs/<名>/` → 可玩成品归档 `./交付物/<名>/`。

---

## 6. 游戏部署与上线分流（已装配技能）

当前 `./.agents/skills/` 已装配 **`toy`**、**`qoder-sites-deploy`**、**`cos-deploy`** 三大部署技能；收到「部署上线 / 发个试玩链接 / 挂 B站」请求时，按游戏特征静默分流，不要求用户记技能名：

| 游戏场景与特征 | 自动选定技能 | 关键红线与注意事项 |
|---|---|---|
| **B站小游戏 / 互动作品 / 视频挂链 / 需 B站榜单与云存档** | `toy` | 全部资源用相对路径，入口 `index.html` 解压后 **≤ 1MB**；遵循「先预览 → 用户确认 → `--yes` 提交审核」两段式；需全服数据库/AI 接口时走「Toy 前端 + Qoder Sites 后端」混合架构。 |
| **需要原生 HTTPS / 仅自己或指定人员内测 / 需要服务端函数与数据库** | `qoder-sites-deploy` | 禁止 `webDirectory: "."`，构建产物或单文件统一放进 `dist/`；新建默认 `private`，切换 `public` 必须先征求确认；脱离 Qoder 客户端时按通道 2 用无头 CLI 执行。 |
| **纯静态大体积网页游戏（>1MB 且不依赖 HTTPS 权限）/ 长期自用展示** | `cos-deploy` | 文件夹与文件名仅用英文/拼音，严禁覆盖已有目录；注意 `<你的域名>` 当前为 HTTP，若需微信内打开或调用陀螺仪/全屏等 HTTPS API，优先改走 `toy` 或 `qoder-sites-deploy`。 |

---

## 7. 热区 + 双冷库协同细则（0 上下文膨胀架构）

为在保持客户端触发精准度的同时备齐「专业游戏 + 知识游戏」两套全量武器库，本空间采用**一主热区 + 双冷库**物理分层：

- **🔥 热区（`./.agents/skills/` · 当前 27 个，唯一联接至 `./.workbuddy/skills/`）**：
  - **调度与融合中枢（2）**：`router`（双冷库总调度）、`knowledge-game-craft`（知识转规则 × 趣味融合 × 验收中枢）
  - **部署出口（3）**：`toy`、`qoder-sites-deploy`、`cos-deploy`
  - **网页/小游戏引擎（6）**：`phaser-core`、`phaser-arcade-physics`、`pixijs-rendering`、`threejs-scene-setup`、`threejs-gltf-loading`、`threejs-materials-lighting`
  - **高频专业学科（10）**：`create-game-assets`、`game-feel`、`game-ui-ux`、`input-systems`、`save-systems`、`audio-design`、`level-design`、`procedural-gen`、`performance-optimization`、`dialogue-systems`
  - **高频趣味玩法模板（4）**：`puzzle`、`roguelike`、`card-game`、`tower-defense`
  - **敏捷流程（2）**：`prototype-fast`、`game-docs`
- **🧊 冷库 A（`./技能库/awesome-gamedev/skills/` · 全量 79 个专业技能，0 常驻上下文）**：
  - 存放其余 **57 个**暂不高频的引擎与玩法：`godot/`（16）、`unity/`（9）、`unreal/`（6）、`ebitengine/`（1）、`other-engines/`（12，含 Roblox/Pygame/LÖVE/Defold/Bevy）、其余 `disciplines/`（5）、其余 `genres/`（5：platformer/rpg/fps-shooter/visual-novel/survival-crafting）、其余 `workflows/`（3：game-jam/steam-publish/itch-publish）。
  - 命中时由 `router` 直接按路径读取指定 `SKILL.md`；若未来某引擎变为长期主力，可拷入 `./.agents/skills/` 升入热区。
- **🧊 冷库 B（`./技能库/game-anything/harness/` · 港大知识游戏套件，0 常驻上下文）**：
  - 完整留存 **35 份原始角色技能（`skills/`）**、**13 套视觉风格包（`kits/style-packs/`）**、**31 种规则原型模板（`kits/genre-templates/`）**、**引擎模板与契约（`kits/engine-templates/`、`kits/schemas/`）** 及 **`ga` CLI / Playwright 验证源码（`cli/`、`agent-api/`）**。
  - **轻用法（日常主力）**：由 `knowledge-game-craft` 按需直读指定风格包 Token、模板结构或方法论参考，结合热区专业游戏技能做成更有趣的网页游戏；
  - **重用法（独立实验）**：若明确需要运行原生 `ga init` / `ga verify`（Playwright 自动化盲测/压测），须在 `./游戏项目/<独立实验名>/` 内隔离运行，严禁在工作区根目录执行其 `install.sh`。

---

## 8. 新技能入库与冷热准入规程（防膨胀硬闸门）

未来每次向本工作空间新增、安装、引入单个技能或开源技能包时，**必须按以下五步闸门执行，严禁跳过评估直接拷贝或安装**：

### 第 1 步：入库前四项体检（先评估，后落盘）
1. **防根目录污染红线**：严禁对工作区根目录执行第三方 `install.sh`、`npx skills add` 全量灌装或写入 `package.json` / `node_modules` / `CLAUDE.md`（防止覆盖 [AGENTS.md](../AGENTS.md) 或冲垮现有架构）。
2. **耦合度核查**：检查技能是否纯独立（自带 `SKILL.md` 即可工作），还是强依赖外部 CLI / 私有 `node_modules` / 特定目录结构；强耦合套件不得拆散塞入热区。
3. **重叠度核查**：对照现有热区（27 个）与双冷库，判断是否与既有能力重复；如为同槽位替代品，先明确取代关系再动手。
4. **安全与可携性核查**：严禁含明文 API Key、个人电脑绝对盘符或越权自动化脚本。

### 第 2 步：冷热分流判定（热区硬上限 ≤ 30 个）

| 拟新增技能的特征 | 强制落点 | 规则说明 |
|---|---|---|
| **高频刚需 + 独立轻量**（知识趣味、网页/小游戏核心、国内部署、通用体验） | **🔥 进热区** `./.agents/skills/<name>/` | 放入后热区总数必须 **≤ 30 个**；若已达上限，执行**「进一退一」**——先将 1 个最低频的热区技能移回对应冷库，再升入新技能。 |
| **批量技能包（≥ 5 个）/ 重型端游引擎 / 小众玩法 / 含大量模板与示范素材 / 强绑外部 CLI 的开源套件** | **🧊 进冷库** `./技能库/<项目名>/` | 纯净归档（剔除 `.git` 与超大演示视频），保持 **0 常驻上下文占用**；若其中有高价值方法论，只提纯 1 个轻量胶水规则进热区或并入既有热区技能。 |

### 第 3 步：唯一入口与物理隔离
- 所有热区技能只写入实体目录 `./.agents/skills/<name>/`（内含规范 `SKILL.md`），由既有 Junction 自动同步到 `./.workbuddy/skills/`，**严禁手工往 `.workbuddy/skills/` 复制或另建第二处软链**。

### 第 4 步：路由接通（不留“装了用不上”的僵尸技能）
- **进热区**：同步更新本文件 §7 热区清单；若为引擎/玩法/知识类技能，同步检查 `./.agents/skills/router/SKILL.md`（或 `knowledge-game-craft`）是否已能自动调度。
- **进冷库**：必须在本文件 §7 及 `router/SKILL.md`（或对应热区融合技能）中写明该冷库的触发信号与按需直读路径。

### 第 5 步：硬校验脚本验真 + 日志留痕
每次增删或升降级技能完毕，**必须运行校验脚本确认 `PASS` 并登记日志**：
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ./.agents/scripts/check-skills.ps1
```
- 脚本自动核验：热区数量 ≤ 30、每个热区技能均含合规 `name`/`description` frontmatter、`.workbuddy/skills` 联接同步一致、`AGENTS.md` ≤ 80 行、零盘符硬编码、零断链、根目录无第三方安装残留。
- 校验通过后，在 `./工作日志.md` 追加一条变更记录（含日期、技能来源、进热区/进冷库清单与校验结果）。
