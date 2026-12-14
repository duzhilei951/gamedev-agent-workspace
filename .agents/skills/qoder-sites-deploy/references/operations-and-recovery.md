# Qoder Sites 操作清单、JSON 模板与故障恢复卡片

本文件服务于 `qoder-sites-deploy` 技能的按需参考，覆盖 PowerShell 安全传参、全量 32 个 CLI 操作索引与典型恢复场景。

---

## 一、外部终端 / PowerShell 调用两模式与传参模板

### 模式 1：无会话直查（无需打开桌面端、秒级返回）
以下命令不依赖 `--session`，可在任意终端直接执行：
- `qoderclicn sites list`（列出自有全量站点、`site_id`、`project_id`、`host`、`access_mode`）
- `qoderclicn sites get_context --input "{}"`（读取当前目录绑定与运行环境）
- `qoderclicn sites operations` / `qoderclicn sites describe <operation>`

### 模式 2：无头 CLI 会话执行（处理 `sites_current_session_required`）
除上述 4 个直查命令外，其余 31 个 Sites 操作均受 `SessionStart` 会话态保护（在外部终端直接调 `qoderclicn sites prepare_site` 等会返回 `sites_current_session_required`）。从 T3 Code / Antigravity / PowerShell 脱离 Qoder 桌面软件调用时，统一通过 Qoder 无头模式执行：

```powershell
qoderclicn -m Fast -p "进入目录 F:\...\my-site，使用 sites 工具把 dist/ 发布为 Qoder Site（displayName: 示例站点, slug: demo-site），完成后返回 site.host 与当前 access_mode。" --no-session-persistence --permission-mode bypass_permissions
```
> 关键参数：`-m Fast`（或 `Auto`）确保使用 Qoder 内置可用模型；`--no-session-persistence` 避免污染交互历史；`--permission-mode bypass_permissions` 允许自动执行 `sites` 工具调用（**敏感操作如 `public` 公开、`delete_project` 必须在外部先经用户明确确认后再下发指令**）。

### 模式 3：会话内直接调用 `sites`（UTF-8 `--input-file` 模板）
在会话内部或带 `--session` 调用时，统一使用临时 UTF-8（无 BOM）文件配合 `--input-file`，避免 PowerShell 引号剥离：

```powershell
$tmpJson = Join-Path $env:TEMP ("qoder-sites-" + [guid]::NewGuid().ToString("N") + ".json")
$payload = @{
    actionId    = [guid]::NewGuid().ToString()
    projectRoot = (Get-Location).Path
    webDirectory = "dist"
    displayName = "示例站点"
    slug        = "demo-site"
}
[System.IO.File]::WriteAllText($tmpJson, ($payload | ConvertTo-Json -Depth 10), (New-Object System.Text.UTF8Encoding($false)))
try {
    qoderclicn sites prepare_site --input-file $tmpJson
} finally {
    Remove-Item $tmpJson -ErrorAction SilentlyContinue
}
```

> 仅当输入为空对象 `{}` 时，才可简写为：`qoderclicn sites get_context --input "{}"`。

---

## 二、常用操作 JSON 输入模板

### 1. 列出站点（`list_sites`）

```json
{
  "scope": "owned",
  "page": 1,
  "size": 20
}
```
（快捷命令：`qoderclicn sites list`）

### 2. 打包静态草稿（`prepare_site`）

- **新建站点**：
```json
{
  "actionId": "<ACTION_UUID>",
  "projectRoot": "<ABS_PROJECT_DIR>",
  "webDirectory": "dist",
  "displayName": "站点展示名",
  "slug": "my-site-slug",
  "spa": false
}
```
- **更新已有站点**：
```json
{
  "actionId": "<NEW_ACTION_UUID>",
  "projectRoot": "<ABS_PROJECT_DIR>",
  "webDirectory": "dist",
  "projectId": "<EXISTING_PROJECT_UUID>",
  "spa": false
}
```

### 3. 查询草稿与发布状态（`get_publish_status`）

```json
{
  "actionId": "<ACTION_UUID>"
}
```

关键返回字段判定：
| 字段状态 | 含义 | 下一步 |
|---|---|---|
| `canPublish: true`, `published: false` | 草稿打包与依赖全部就绪 | 调用 `publish_site` |
| `operation.state` 为 `queued`/`running` | 发布异步进行中 | 等待 `retryAfterMs` 后再次 `get_publish_status` |
| `published: true`, `operation.committed: true` | **正式上线成功** | 从 `site.host` 拼接 `https://<host>` 交付用户 |
| `readiness: "publication_completed"`, `published: false` | 历史版本，已被更新版本替代 | 若需回滚当前内容，用新 `actionId` 重跑 `prepare_site` |
| `blockers` 非空 | 存在阻塞（如 Secret 未同步） | 根据 `blockers[].code` / `state` 处置 |

### 4. 发布草稿（`publish_site`）

```json
{
  "actionId": "<ACTION_UUID>"
}
```

### 5. 读取与修改访问权限（`get_site_access` / `update_access_policy`）

```json
{
  "siteId": "<SITE_UUID>"
}
```
拿到 `accessRef` 后切换模式（`private` / `selected` / `public` / `organization`）：
```json
{
  "siteId": "<SITE_UUID>",
  "requestId": "<REQUEST_UUID>",
  "accessRef": "<ACCESS_REF>",
  "mode": "public",
  "confirmPublic": true
}
```
> **警告**：设为 `public` 必须先获用户明确同意，且 `confirmPublic` 为 `true`。

### 6. 查看站点详情与流量（`get_site` / `get_analytics`）

```json
{
  "siteId": "<SITE_UUID>",
  "include": ["backend", "functions", "secrets", "storage"]
}
```
```json
{
  "siteId": "<SITE_UUID>",
  "window": "7d",
  "metric": "pv"
}
```

---

## 三、全量 32 个 CLI 操作速查分组

| 分组 | 操作名（`qoderclicn sites <op>`） | 用途 | 只读 |
|---|---|---|---|
| **上下文与发布** | `get_context` | 读取本机工作目录绑定与运行时环境 | ✅ |
| | `prepare_site` | 打包并上传不可变草稿（生成 `.qoder.site`） | ❌ |
| | `publish_site` | 将就绪草稿正式发布上线 | ❌ |
| | `get_publish_status` | 查询 `actionId` 打包、依赖与上线状态 | ✅ |
| **站点管理** | `list_sites` | 分页列出自有或共享给当前账号的站点 | ✅ |
| | `get_site` | 读取站点详情与后端摘要 | ✅ |
| | `update_site` | 修改 `displayName` 或 `subdomain`（二选一） | ❌ |
| | `check_subdomain` | 校验 3–51 字符原始子域名前缀是否可用 | ✅ |
| | `resume_site` | 恢复已暂停站点的公网访问 | ❌ |
| | `delete_project` | 彻底删除站点与后端资源（需 `confirmDisplayName` + `confirm: true`） | ❌ |
| | `get_analytics` | 查询 24h / 7d / 30d 的 PV 或估算 UV | ✅ |
| | `get_operation` | 轮询异步操作进度（`retryAfterMs`） | ✅ |
| **权限与访客** | `get_site_access` | 读取访问模式与受邀访客列表 | ✅ |
| | `update_access_policy` | 修改访问策略（公开/私有/指定/组织） | ❌ |
| | `put_access_target` | 按邮箱或 Qoder UID 添加受邀访客 | ❌ |
| | `remove_access_target` | 移除指定受邀访客 | ❌ |
| **后端与日志** | `ensure_backend` | 开通 `database` / `functions` / `storage` / `qoder` | ❌ |
| | `release_backend` | 释放后端资源（需 `backendRef` + `confirm: true`） | ❌ |
| | `delete_secret` | 删除应用 Secret 元数据（需 `secretRef` + `confirm: true`） | ❌ |
| | `get_function_logs` | 查询 Function 请求记录或日志输出 | ✅ |
| **数据库** | `get_database_schema` | 读取表结构摘要或刷新目录（`refresh: true`） | ✅/❌ |
| | `create_database_migration` | 生成受限 DDL 迁移计划（不立即执行） | ❌ |
| | `get_database_migration` | 恢复/查看已有迁移计划详情 | ✅ |
| | `apply_database_migration` | 执行已审阅的迁移计划（需 `planRef` + `confirm: true`） | ❌ |
| | `query_database_rows` | Owner 只读查询业务表数据 | ✅ |
| | `insert_database_rows` | Owner 批量插入 1–100 行数据 | ❌ |
| | `update_database_row` | Owner 按完整主键更新单行数据 | ❌ |
| | `delete_database_row` | Owner 按完整主键删除单行数据 | ❌ |
| **对象存储** | `list_storage_objects` | 列出私有存储桶中的对象元数据 | ✅ |
| | `upload_storage_file` | Owner 上传单文件（≤ 10 MiB） | ❌ |
| | `download_storage_file` | Owner 下载对象到工作区新文件（≤ 10 MiB） | ❌ |
| | `delete_storage_object` | Owner 删除指定精确路径对象 | ❌ |

> 字段细节以 `qoderclicn sites describe <operation>` 输出的 JSON Schema 为准。

---

## 四、高频异常与恢复决策卡

1. **`prepare_site` 中断或 `descriptorStatus` 非 `written`**：
   - 保留原 `actionId` 和完全相同的参数，重新运行 `prepare_site`（服务端会复用已冻结的 ZIP 包恢复描述符，不会新建重复站点）。
2. **`publish_site` 超时或连接断开**：
   - 先用原 `actionId` 跑 `get_publish_status`：
     - `published: true` → 实际已发布成功，直接交付链接；
     - `publishOperationId` 存在且在运行 → 按 `retryAfterMs` 轮询至终态；
     - 无发布 Operation 且 `canPublish: true` → 用同一 `actionId` 重试一次 `publish_site`。
3. **`sites_document_invalid`（本地 `.qoder.site` 描述符损坏）**：
   - 先将损坏文件改名加 `.bak` 后缀留存；
   - 调 `list_sites` 确认线上原有 `projectId`；
   - 用新 `actionId` + 原 `projectId` 执行 `prepare_site` 重建合法描述符。
4. **`sites_quota_exceeded`（配额受限）**：
   - 停止写入操作，按返回的 `resource` / `used` / `limit` 如实向用户播报：
     - `sites_total`：可发布网站总数已达上限（`used/limit`）；
     - `backend_sites`（`limit > 0`）：可开通数据库与存储的网站数已达上限（`used/limit`）；
     - `backend_sites`（`limit == 0`）：当前计划仅支持静态站点，需升级套餐后开通数据库与存储；
     - `storage_bytes`：部署空间容量不足（播报 `used / reserved / requested / limit`）。
   - **禁止**擅自删除旧站或释放后端来凑额度。
5. **Secret 同步等待（`sites_secret_not_ready` / `sync_pending`）**：
   - 等待返回的 `retryAfterMs` 后再次调用 `get_publish_status`，不要重复生成新草稿。
