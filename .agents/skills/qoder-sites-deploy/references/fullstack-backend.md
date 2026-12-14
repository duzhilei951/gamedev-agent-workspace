# Qoder Sites 动态全栈开发与部署规范

当站点需要服务端接口、持久化数据库、私有文件存储或受控第三方 API 密钥时，按本规范组织源码并执行四步部署流水线。

---

## 一、推荐目录结构

```text
my-fullstack-site/
├── dist/                   # webDirectory：仅放最终前端构建产物（必须含 index.html）
│   ├── index.html
│   └── assets/...
├── functions/              # functionDirectory：Edge Function 目录（必须放在 dist 之外）
│   ├── index.ts            # 入口文件，打包为 runtime/app.zip
│   └── shared/...          # 公共模块，用相对路径 + 显式扩展名导入
└── dev/                    # 本地开发辅助脚本（绝不打入 dist 或 functions）
```

### 硬约束
- **严禁**把 `.git`、`node_modules`、`.env*`、私钥或 `_qoder/` 目录放进 `dist/` 或 `functions/`。
- 本地打包限制：单文件 ≤ 50 MiB，单目录扫描 ≤ 10,000 文件，服务端发布包（artifact）限制 **50 MiB**。
- **保留平台保留路径**：前端路由与静态资源不得占用 `/api`、`/internal`、`/functions`、`/storage`、`/rest/v1`、`/supabase`、`/__qoder_auth`、`/__qoder_internal`。

---

## 二、Edge Functions 规范（`functions/index.ts`）

1. **运行契约**：
   - 入口固定为 `functions/index.ts`，运行时为 Deno Edge Runtime，使用 `Deno.serve(handler)` 导出 HTTP 服务（不能用 Express 监听端口或常驻进程）。
   - 所有相对导入必须写明扩展名（如 `import { helper } from "./shared/helper.ts";`）。
2. **浏览器调用路径**：
   - 前端一律使用**同源相对路径** `/functions/v1/app`（支持子路径如 `/functions/v1/app/todos`），禁止硬编码物理函数地址或 localhost。
   - 携带同源凭证：`credentials: "same-origin"`。
3. **访客身份读取**：
   - 网关校验登录态与站点权限后，会清理伪造请求头并注入 `x-qoder-user-context`（仅传给 Function）。
   - 若服务端需识别登录用户（`user_id`、`name`、`picture`），在后端解析该上下文并校验权限，**绝不信任前端传入的 `userId` 字段**。
   - 若站点设为 `public` 且需匿名访客使用，接口内部应做白名单路由与参数校验；私密接口在未登录时返回 `401`，前端引导至 `/__qoder_auth/start?return_path=...`。

---

## 三、四步动态全栈发布流水线

### 第 1 步：静态引导建站（Bootstrap）
用 `<BOOTSTRAP_ACTION>` 调 `prepare_site` 上传纯前端 `dist/`（不传 `functionDirectory`、`databaseAccess`、`schemaRef`），获取 `<PROJECT_ID>` 与 `<SITE_ID>`。**不要对这个引导草稿调用 `publish_site`**。

### 第 2 步：开通后端能力（`ensure_backend`）
向用户确认后，执行：
```json
{
  "siteId": "<SITE_UUID>",
  "requestId": "<ENSURE_REQUEST_UUID>",
  "capabilities": ["database", "functions"],
  "databaseAccessModel": "function_backend"
}
```
- 需要文件上传/存储功能时，在 `capabilities` 中追加 `"storage"`。
- 若使用服务端内置 Storage SDK，在 Function 中使用平台注入路径 `import { storage } from "./_qoder/storage.mjs";`（本地不可自行建 `functions/_qoder` 目录）。
- 拿到 `operation.operation_id` 后轮询 `get_operation` 至终态成功，再用 `get_site`（`include: ["backend", "storage"]`）复核。

### 第 3 步：数据库建表与迁移（若启用数据库）
1. 调用 `get_database_schema`（`{"siteId": "<SITE_UUID>"}`）取得 `<SCHEMA_BEFORE>`。
2. 编写受限 DDL（仅允许 `CREATE TABLE`、`ALTER TABLE ... ADD COLUMN`、`CREATE INDEX`，禁止写 `INSERT/UPDATE/DELETE` 业务数据或密钥）：
   ```json
   {
     "siteId": "<SITE_UUID>",
     "requestId": "<PLAN_REQUEST_UUID>",
     "clientMigrationId": "<MIGRATION_UUID>",
     "displayName": "初始化业务表",
     "schemaRef": "<SCHEMA_BEFORE>",
     "sql": "CREATE TABLE IF NOT EXISTS ...",
     "accessPolicies": []
   }
   ```
   调用 `create_database_migration` 拿到 `migration.migration_id` 与 `planRef`。
3. 确认 SQL 与变更项无误后，调用 `apply_database_migration`（`confirm: true`），轮询 `get_operation` 至成功。
4. **重新调用 `get_database_schema`** 获取最新 `<SCHEMA_AFTER>`。

### 第 4 步：全栈打包与上线
用新的 `<ACTION_A>` 调用 `prepare_site`：
```json
{
  "actionId": "<ACTION_A>",
  "projectRoot": "<ABS_PROJECT_DIR>",
  "webDirectory": "dist",
  "functionDirectory": "functions",
  "projectId": "<PROJECT_UUID>",
  "databaseAccess": "read_write",
  "schemaRef": "<SCHEMA_AFTER>",
  "secretNames": []
}
```
- 若后端依赖第三方密钥（如 `APP_API_KEY`），只把**变量名**放入 `secretNames`（格式 `[A-Z_][A-Z0-9_]{0,127}`，避开 `QODER_`、`SUPABASE_`、`POSTGRES_`、`DATABASE_URL` 等保留名），绝不在参数或聊天中传入密钥值。
- `get_publish_status` 若提示缺少 Secret 值，请用户在 Qoder Sites Settings 中录入，等待 `sync_pending` 结束后再 `publish_site`。
- `publish_site` 后轮询 `get_publish_status` 至 `published: true`，并对线上 `/functions/v1/app` 接口做一次实际请求验收。

---

## 四、已上线站点迭代数据库（不中断线上服务）

遵循 **Expand-and-Contract（先扩后缩）** 原则：
1. 先提交兼容旧版 Function 的增量 DDL（新增表或可空列），迁移生效后再发布新版 Function；
2. 确认新版上线并稳定运行后，再在下一轮独立变更中清理废弃字段。
