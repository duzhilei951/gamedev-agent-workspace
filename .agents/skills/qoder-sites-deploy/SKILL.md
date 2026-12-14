---
name: qoder-sites-deploy
version: 1.0.0
display_name: Qoder Sites 脱离客户端全栈部署
display_name_en: Qoder Sites Standalone Deploy
description: >-
  脱离 Qoder 桌面客户端，直接通过本机 `qoderclicn sites` 部署、更新、运维与权限管理 Qoder Sites（`*.qoder.zone`，原生 HTTPS）。
  支持纯静态 HTML/单页应用、以及带服务端函数（Edge Functions）、云数据库（PostgreSQL）、对象存储与 Secrets 的动态全栈 Agent App。
  当用户说「部署到 Qoder」「发到 Qoder Sites」「不用打开 Qoder 部署网页」「部署带后端/数据库的网页」「看看我有哪些 Qoder 站点」「把 Qoder 站点改成公开/仅自己可见」「更新 Qoder 线上页面」「查 Qoder 站点访问量 PV/UV」时触发。
---

# Qoder Sites Standalone Deploy（脱离客户端全栈部署）

直接调用本机 `qoderclicn sites` CLI 与本地已登录态完成 Qoder Sites 的静态与全栈（数据库 / Edge Functions / 对象存储）发布、更新、权限控制与运维诊断，**无需打开 Qoder 桌面软件**。

## 定位与适用边界

- **适合**：需要**原生 HTTPS（`*.qoder.zone`）**、**访问权限控制**（公开 / 仅自己 / 指定邮箱或 UID / 组织内）、**服务端函数 + 云数据库 + 私有对象存储**的动态应用，或快速上线单页/前端构建产物。
- **不适合**：纯静长期自有域名固定资产（用 `cos-deploy`）、B站视频挂链与互动小游戏（用 `toy`）。
- **路径纪律**：绝不硬编码绝对盘符，所有临时 JSON 参数文件写到工作目录临时路径或系统 `$env:TEMP`，用完即删；绝不手写或篡改 `.qoder.site` 描述符文件。

## 前置检查与双通道调用规范（实测关键）

1. **检查 CLI 与登录态**：
   ```powershell
   $cli = (Get-Command qoderclicn -ErrorAction SilentlyContinue).Source
   if (-not $cli) { Write-Error "未找到 qoderclicn，请确认已安装 Qoder CN CLI 并登录"; return }
   qoderclicn status
   qoderclicn sites get_context --input "{}"
   ```
   - 确认 `qoderclicn sites get_context --input "{}"` 输出 `"ok": true` 且 `result.runtime.productId` 存在。若未登录，引导用户在 Qoder CLI (`qoderclicn login`) 或桌面端完成登录。
   - 检查 `result.local.sites`（已验证绑定）与 `result.local.unavailableSites`（失效绑定，如 `sites_document_invalid`，不可忽略或直接覆盖，需按恢复规范处理）。

2. **双通道调用铁律（避免 `sites_current_session_required`）**：
   经实测，`qoderclicn sites` 分两类接口：
   - **通道 1 · 裸命令直查（毫秒级，无需 session）**：仅限 `qoderclicn sites list`（列出自有 20+ 站点与 URL）、`qoderclicn sites operations`、`qoderclicn sites describe <op>`、`qoderclicn sites get_context --input "{}"`。
   - **通道 2 · 会话态写/详情操作（`prepare_site`、`publish_site`、`get_publish_status`、`get_site`、`get_site_access`、`update_access_policy`、`ensure_backend`、数据库与存储等）**：
     - 若当前本身就在 Qoder CLI/Desktop 会话中，直接用 `--session <id>` + `--input-file <utf8.json>` 执行；
     - **若从外部终端 / T3 Code / Antigravity 调用**（裸调会报 `sites_current_session_required`），必须通过 **Qoder 无头 CLI** 唤醒自带的 `SessionStart` 上下文来执行（全程不打开 Qoder 桌面软件）：
       ```powershell
       qoderclicn -m Fast -p "<把构建目录、projectRoot、operation与确认后参数写清>" --no-session-persistence --permission-mode bypass_permissions
       ```
       > 务必显式带 `-m Fast`（或 `-m Auto`），避免宿主默认模型配置失效导致 404；若需查看完整状态，加 `--output-format json`。
   - **PowerShell JSON 传参铁律**：在通道 2 直接调用或拼接时，所有含字段/中文/路径的 JSON 一律写入 UTF-8 无 BOM 临时文件配 `--input-file <path>`，绝不在 PowerShell 命令行拼接嵌套引号。
   - **操作自描述兜底**：不确定的参数字段，先跑通道 1 的 `qoderclicn sites describe <operation>` 查看实时 JSON Schema。

## 核心工作流

### A. 首次发布纯静态网页 / 单文件 HTML

1. **准备独立输出目录（硬规矩）**：
   - **禁止**传 `webDirectory: "."`。
   - 框架项目（Vite/React 等）先执行构建，确认输出目录（如 `dist/`）内含 `index.html` 且不含 `.git`、`node_modules`、`.env*`。
   - **单文件 HTML 项目**（无构建步骤）：在项目目录内创建 `dist/` 子目录，把入口重命名/复制为 `dist/index.html`（连同所需静态资源），设置 `webDirectory: "dist"`。
   - 保持 `projectRoot` 为选定站点根目录的绝对路径（位于 `get_context.local.projectRoot` 之内）。
2. **确定站点标识**：
   - 生成新 UUID 作为 `actionId`（`[guid]::NewGuid().ToString()`），**重试同一发布意图时必须沿用同一 `actionId`**。
   - 新建站点：取 2–3 个英文/拼音小写连字符单词作为 `slug`（3–51 字符，避免 `preview-`、`qoder-`、`qsites-` 前缀），设置 `displayName`。若用户明确指定了域名前缀，传 `subdomain`；否则省略 `subdomain` 由服务端按 `slug` 分配。
   - 若目录下已有 `.qoder.site` 且用户明确要在当前账号下另建全新站点（而非更新旧站），才传 `"createNewSite": true`（且不传 `projectId`）。
3. **打包上传草稿（`prepare_site`）**：
   - 写入 JSON 参数后执行 `qoderclicn sites prepare_site --input-file <tmp.json>`。
   - 检查返回 `descriptorStatus`：若为 `pending` 或本地写入失败，按相同 `actionId` 与原参数重试一次恢复。
4. **检查草稿就绪度（`get_publish_status`）**：
   - 传入 `{"actionId": "<ACTION_ID>"}`，确认 `artifactReady: true`、`dependenciesReady: true`、`blockers: []`、`canPublish: true`。
5. **正式上线（`publish_site`）**：
   - 调用 `qoderclicn sites publish_site --input-file <tmp.json>`（仅传 `{"actionId": "<ACTION_ID>"}`）。
   - **必须轮询 `get_publish_status`**（按返回的 `retryAfterMs` 间隔等待），直到 `published: true` 且 `operation.state: "succeeded"`，再从 `site.host` / `site.url` 取出实际线上地址（`https://<host>`）交付用户。
   - **注意**：新建站点默认访问权限为 `private`（仅自己可见）。交付时**必须明确告知当前访问权限**，如需对外公开，确认后再执行工作流 D 切换为 `public`。

### B. 更新已有站点

1. **定位目标站点**：
   - 优先从 `get_context.local.sites` 匹配目标目录的 `projectId`；若无本地绑定，先跑 `qoderclicn sites list` 或 `list_sites` 找到对应 `project_id` 与 `site_id` 并与用户确认。
   - **禁止**在未确认的情况下把更新发成第二个新站点。
2. **准备新版本并发布**：
   - 生成新的 `actionId`，在 `prepare_site` 中带上原 `"projectId": "<PROJECT_ID>"`（不传 `createNewSite` 和 `subdomain`）。
   - 走完 `get_publish_status` → `publish_site` → `get_publish_status`（`published: true`）闭环。
   - 保持原有公开/私密权限不变，除非用户要求修改。

### C. 动态全栈应用（服务端函数 + 云数据库 + 对象存储）

当网页需要后端 API、数据持久化或文件存储时，**不能直接一步到位带函数+数据库建站**，必须按「静态引导 → 开通后端 → 数据库迁移 → 全栈发布」四步走（详细字段与约束见 `references/fullstack-backend.md`）：

1. **静态引导草稿**：用 `<BOOTSTRAP_ACTION>` 先调 `prepare_site` 上传前端静态包（不带 `functionDirectory` / `databaseAccess` / `schemaRef`），拿到 `<PROJECT_ID>` 与 `<SITE_ID>`，**不要发布这个引导草稿**。
2. **开通后端能力（`ensure_backend`）**：
   - 先征得用户对开通云资源的确认后，调用 `ensure_backend`（`capabilities: ["database", "functions"]`，按需加 `"storage"`；新库务必传 `databaseAccessModel: "function_backend"`）。
   - 轮询 `get_operation` 至终态成功，再用 `get_site`（`include: ["backend", "storage"]`）核验各能力就绪。
3. **执行数据库迁移（若用库）**：
   - `get_database_schema` 取当前 `<SCHEMA_BEFORE>`；
   - `create_database_migration` 提交受限 DDL（`CREATE TABLE` / `ALTER TABLE ADD COLUMN` / `CREATE INDEX`，`accessPolicies: []`），审阅变更后调 `apply_database_migration`（`confirm: true`）并轮询 `get_operation`；
   - **迁移成功后重新调 `get_database_schema`** 拿到最新 `<SCHEMA_AFTER>`。
4. **全栈打包与发布**：
   - 服务端函数代码放在 `functions/`（入口 `index.ts`，使用 `Deno.serve(...)`，前端通过同源 `/functions/v1/app` 调用）；
   - 用新的 `<ACTION_A>` 调 `prepare_site`，带上 `projectId`、`webDirectory`、`functionDirectory`、`databaseAccess`（`read_only`/`read_write`）、`schemaRef: "<SCHEMA_AFTER>"`（以及用到的 `secretNames`，**绝不传 Secret 明文值**）；
   - 若有待同步的应用 Secret，提示用户到 Qoder Sites Settings 填写（本机 CLI `secretValueInput: false` 不直接输密钥），待 `get_publish_status` 就绪后 `publish_site` 并验证。

### D. 站点权限、访问控制与运维管理

所有修改类操作均采用 **「先读取透明引用 Ref → 带稳定 `requestId` 写入 → 读回验证」** 模式（详细操作表见 `references/operations-and-recovery.md`）：

- **查看站点详情与流量**：`get_site`（按需 `include: ["backend","functions","secrets","storage"]`）、`get_analytics`（`24h`/`7d`/`30d` 的 `pv`/`uv`）、`get_function_logs`（查请求与日志输出）。
- **修改访问权限**：先 `get_site_access` 拿到 `accessRef`；再 `update_access_policy` 切换 `private` / `selected` / `public` / `organization`。**切换为 `public` 前必须向用户明确确认，并传 `confirmPublic: true`**。
- **邀请/移除指定访问者**：用 `accessRef` 调 `put_access_target`（传邮箱或 Qoder UID）或 `remove_access_target`。
- **恢复被暂停站点**：先 `get_site` 拿 `siteRef`，再调 `resume_site`（`confirm: true`），最后验证 `lifecycle: "active"`。
- **改名/改子域名**：`get_site` 拿 `siteRef`；改子域名前先调 `check_subdomain` 校验 3–51 字符原始前缀，再调 `update_site`（注意：改域名会使旧链接失效，需提前告知用户）。
- **删除项目**：破坏性操作！必须先解释资源与数据将被彻底清除并获明确授权，再带 `confirmDisplayName` 与 `confirm: true` 调 `delete_project`。

### E. 故障恢复与限额处理

- **发布/准备超时或丢响应**：**严禁新开 `actionId` 重试！** 先用原 `actionId` 调 `get_publish_status` 查看真实状态；若 `prepare_site` 中断且无记录，用原 `actionId` 与原参数重跑 `prepare_site` 即可续传。
- **遇到 `sites_document_invalid`**：保留损坏的 `.qoder.site`（可重命名为 `.bak` 备份），不可静默覆盖或另建站点，向用户报告并从 `list_sites` 确认原 `projectId` 后重新 `prepare_site`。
- **遇到 `sites_quota_exceeded` / `sites_rate_limited` / `artifact_size_exceeded`**：立即停止写入、保留原 `actionId` 与项目状态，用自然语言向用户如实说明当前用量与上限（如 `sites_total`、`backend_sites`、`storage_bytes`），不要试图通过删旧站或改域名绕过限额。

## 不要做的事

- **不要**把 `webDirectory` 设为 `"."`（必须用 `dist/` 或 `web/` 等独立构建/输出子目录）。
- **不要**在 PowerShell 中手工拼接含嵌套引号的多层 JSON 给 `--input`（统一写临时 UTF-8 JSON 文件配 `--input-file`）。
- **不要**在未经用户确认下把私有站点设为 `public`（`confirmPublic: true`）或执行 `delete_project` / `release_backend`。
- **不要**把 Secret 明文、API Key、`.env`、`node_modules`、`.git` 放进前端构建产物或 CLI 参数中。
- **不要**只看到 `prepare_site` 成功或 `publish_site` 刚返回 `publishOperationId` 就汇报“已上线”——必须轮询 `get_publish_status` 直到 `published: true` 再交付实际 `https://<host>`。
- **不要**手改 `.qoder.site` 文件内容或把内部 opaque Ref（`siteRef`/`accessRef`/`schemaRef`）大段粘贴到给用户的回复中。

## 渐进加载指引

- 查看 32 个 CLI 操作完整清单、JSON 传参模板、权限与故障恢复卡片 → 读 `references/operations-and-recovery.md`
- 需要部署带服务端函数、云数据库、对象存储或 Secrets 的动态全栈站点 → 读 `references/fullstack-backend.md`
