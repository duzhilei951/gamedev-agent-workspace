# 冷库 B（Game-Anything）风格包与玩法原型速查索引

> 实体目录位于 `./技能库/game-anything/harness/kits/`（冷库不占上下文；锁定 1 个风格包和 1 个原型后再按具体路径读取对应 `pack.json` / `tokens.css` / `tokens.mjs` / `recipes.mjs` / `rules/`）。

---

## 一、13 套视觉风格包（`./技能库/game-anything/harness/kits/style-packs/<id>/`）

| 风格包 ID | 视觉气质 | 最适合的知识/趣味题材 | 维度倾向 |
|---|---|---|---|
| `ink-and-paper` | 钢笔纸墨、手绘批注、复古版画 | 历史人文、经济学、新闻/逻辑推理、诗词汉字、纸面策略 | 2D |
| `flat-vector` | 干净扁平矢量、高可读信息图形 | 计算机/算法、电路/管网、逻辑谜题、城市/流程调度、职场培训 | 2D |
| `cozy-pixel` | 温暖治愈像素风、高亲和力 | 生态/农耕、遗传育种、模拟经营、肉鸽/动作 RPG、轻度教学 | 2D |
| `bold-comic` | 粗黑描边美漫/波普撞色、强张力 | 辩论/庭审拍案、商业博弈、应急救援、节奏街机、B站吸睛小游戏 | 2D |
| `textured-wash` | 水彩肌理、自然晕染、绘本氛围 | 地理气候、自然生态、生物钓鱼、生存探索、艺术与音乐 | 2D |
| `monochrome-dither` | 单色复古抖动、侦探报刊/老终端 | 悬疑查案、审计找茬、暗黑策略、极客算法、硬核解密 | 2D |
| `neon-instrument` | 暗底霓虹精密仪表、示波器/控制台 | 物理波动、金融量化、网络安全、航天轨道、硬核仿真仪表 | 2D |
| `paper-cut-theatre` | 多层剪纸皮影舞台、景深层次 | 故事互动、文化科普、戏剧抉择、科普绘本剧场 | 2D |
| `chunky-8bit` | 硬朗 8-bit 复古街机、高对比度 | 快节奏街机反应、经典平台跳跃、怀旧小游戏 | 2D |
| `clay-stopmotion` | 黏土定格动画质感、圆润手工感 | 低龄/大众科普、趣味物理、轻松休闲互动 | 2D/3D |
| `low-poly-diorama` | 低多边形微缩沙盘模型 | 3D 杠杆平衡、交通调度、滑翔/气象、城市微缩沙盘 | 3D |
| `toon-3d` | 三渲二卡通渲染、明快轮廓 | 3D 趣味运动、轻松教学互动、物理实验演示 | 3D |
| `voxel-workshop` | 体素方块工坊、清晰几何结构 | 空间几何、结构力学、建造沙盒、三维搭建 | 3D |

> **复用技巧**：读取 `<id>/tokens.css`（UI 角色变量与 `ga-button`/`ga-panel`/`ga-hud`/`ga-card`/`ga-toast` 规范）和 `<id>/tokens.mjs` / `recipes.mjs`（Canvas/Phaser 描边、抖动、色彩与材质配方），即可直接套用到任意网页游戏工程中。

---

## 二、31 种规则原型模板（`./技能库/game-anything/harness/kits/genre-templates/<id>/`）

按「玩家核心重复决策」归类，先选定知识点对应的博弈动作，再按需查阅该模板目录下的 `rules/` 与 `game/`：

| 玩法大类 | 模板 ID（冷库路径） | 核心博弈动作 | 极佳知识嫁接场景 |
|---|---|---|---|
| **卡牌与构筑** | `card-roguelite`、`card-duel` | 针对危机出牌反制、路线抉择、卡组升级 | 理财风控、急救处置、项目管理、化学反应配对、安全攻防 |
| **工位与流程调度** | `room-management`、`production-chain`、`conveyor-action` | 接单排程、上下游串联、实时阈值分拣 | 算法复杂度/排序、工厂精益流程、医疗分诊、运维流水线 |
| **策略与政策博弈** | `policy-turns`、`forecast-duel`、`city-builder`、`rts-lite`、`auto-battler` | 回合政策权衡、看信号做预测、区域规划、兵种/资源编排 | 宏观货币政策、气象/市场预测、城市防洪治理、生态食物链 |
| **解谜与推理** | `logic-puzzle`、`investigation`、`courtroom-reaction`、`orbital-puzzle` | 信号路由、线索对质、抓矛盾拍案、重力轨道规划 | 逻辑门与电路、法律举证与合规、谣言/数据打假、天体力学 |
| **建造与物理工程** | `builder-sandbox`、`truss-bridge`、`balance-3d`、`traffic-3d` | 预算内连通路径、桁架受力测试、3D 杠杆力矩、3D 信号灯配时 | 建筑结构力学、电力/水网规划、交通工程、物理杠杆平衡 |
| **塔防与网格战术** | `tower-defense`、`grid-tactics` | 路径布防拦截、地形与视野站位博弈 | 免疫系统、网络安全防火墙、传染病阻断、军事/地理地形 |
| **叙事与情景角色** | `branching-story`、`story-rpg` | 关键承诺取舍、团队应对质疑、多线结局 | 历史转折点、商业谈判、职场沟通、伦理两难推演 |
| **模拟与养成** | `breeding-sim`、`survival-crafting`、`fishing` | 性状遗传配对、资源保温/生存循环、因地制宜选装备 | 孟德尔遗传学、极地生存与热力学、水域生态调查 |
| **动作与街机** | `action-rpg`、`platformer`、`timing-arcade`、`racing`、`soaring-race`、`sports` | 闪避抓窗口、惯性跳跃、节拍蓄力、气流滑翔、力学控制 | 音乐节拍/和声、力学惯性与能量守恒、空气动力学、反应训练 |

---

## 三、如何把冷库模板“变好玩”（防枯燥必做动作）

冷库模板默认偏向精简规则演示。将其引入 `./游戏项目/<名>/` 时，**务必叠加热区专业游戏技能**：
1. 叠加 `game-feel`：补齐命中顿帧、数值跳字、连锁 Combo 反馈、镜头轻震与错误警报动效；
2. 叠加 `audio-design`：用 Web Audio 合成清脆的交互音效与递增音阶（连续正确操作升调反馈）；
3. 叠加 `roguelike` / `card-game` / `level-design`：把单局做成 3～5 个节奏递进的波次/关卡，加入随机事件或局内三选一强化，瞬间拉高“再来一把”的重玩冲动。
