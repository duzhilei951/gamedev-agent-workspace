# B站 Toy 动态能力接入与混合后端指南

当用户在 B站 Toy 平台需要**动态功能**（排行榜、云存档、跨端横屏沉浸、分享海报、或接自有后端数据/AI 接口）时，按本指南选型与实现。

---

## 一、先划清边界：B站 Toy 能做什么、不能做什么？

| 需求类型 | Toy 是否原生支持 | 正确实现方式 |
|---|---|---|
| **B站全站排行榜（最多 5 个榜位）** | ✅ 原生支持 | 使用 Toy JS SDK `submitScore` / `getRankList` / `getMyRank` |
| **跨设备玩家云存档** | ✅ 原生支持 | 使用 Toy JS SDK `getCloudStorage` / `setCloudStorage` |
| **B站 App 自动横屏沉浸 + 安全区** | ✅ 原生支持 | 使用 Toy JS SDK `setContainerMode` / `onContainerChange` |
| **官方二维码海报与分享面板** | ✅ 原生支持 | 使用 Toy JS SDK `getQrCode` / `sharePicture` / `share` |
| **把 Node / Python / 数据库直接托管在 B站** | ❌ **不支持** | Toy 包体只承载静态前端资源 |
| **自定义后端 API / AI 对话 / 全服业务数据库** | 🟡 **外联实现** | 前端发在 B站 Toy，后端通过 `qoder-sites-deploy`（`*.qoder.zone` HTTPS）或自有 HTTPS 服务器提供接口（**需在 B站开放平台申请并获批外网访问/白名单域名后调用**） |

---

## 二、Toy JS SDK 零侵入接入模板（离线 / 微信 / 外站自动降级）

为保证同一份代码既能在 B站 App/网页满血跑 SDK，又能在本地双击、微信或外部站点零报错运行，推荐封装独立桥接模块（参考实战样例：`<工作区>/智能体台账/汉字焕新-视频项目/汉字三角洲-游戏项目/src_3d/js/bili_toy.js`）：

1. **环境探测与按需加载**：
   - 仅当 `location.hostname.endsWith("bilibili.com")` 时动态加载官方 `toy-sdk.js`；非 B站环境直接走 `localStorage` 降级分支，避免外部站点报脚本加载错误。
2. **安全区与自动横屏沉浸**：
   - 进入核心交互/战场时调用 `setContainerMode("landscape")`（退回大厅恢复自由方向），监听 `onContainerChange` 读取 `safeArea` 给顶部按钮留出胶囊避让空间。
3. **云存档无损合并（严防限流 `307044`）**：
   - 启动时单次批量 `getCloudStorage([...keys])` 与本地进度取优合并；
   - **只在过关/结算/关键保存节点**单次批量 `setCloudStorage({...})`，绝不在高频点击或帧循环中落盘；
   - 捕获 `error.type === "http_error" && error.code === 307044` 时做指数退避 + 友好提示，绝不立即死循环重试。
4. **全站排行榜防刷与缓存**：
   - 仅结算时调一次 `submitScore`；
   - `getRankList` / `getMyRank` 结果本地缓存（如 60 秒以上），不启用 `setInterval` 自动轮询。

---

## 三、混合动态架构：B站 Toy 前端 + Qoder Sites 后端

当游戏或互动网页除了个人存档/榜单，还需要**全局题库下发、AI 实时批改、玩家投稿审核或业务数据库**时：

1. **后端部署（Qoder Sites）**：
   - 用 `qoder-sites-deploy` 部署带 Edge Functions（`/functions/v1/app`）与云数据库（PostgreSQL）的后端站点，获得原生 HTTPS 域名（`https://<slug>.qoder.zone`）。
   - 该站点可设为 `public`（仅开放所需业务接口路径，严禁把管理密钥下发到前端）并在 Function 中严格校验入参、CORS `Access-Control-Allow-Origin` 与限流。
2. **前端部署（B站 Toy）**：
   - 前端静态包通过 `toy` 发布到 `https://www.bilibili.com/toy/<slug>/index.html`。
   - 前端将后端接口地址配置为 Qoder Sites 的 HTTPS URL，并做离线/接口不可达时的兜底提示。
   - **合规前置**：发布前确认已按 B站 Toy 开放平台规定申请并通过所需的外网域名/网络能力权限，切勿在未获批时硬连未授权外部接口。
