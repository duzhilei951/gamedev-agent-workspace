# 第三方部署与注册指南（开源版）

本仓库**不附带任何账号凭据与个人站点**。三条部署通道任选其一，全部用你自己的账号注册后开箱体检。

## 0. 开箱体检（所有通道通用）

1. 用你的智能体工具（Codex / OpenCode / Antigravity / Workbuddy 等）打开本文件夹。
2. 发送握手句：「请做自我介绍：说明你的定位、核心能力、允许与禁止的边界红线、先问清单以及产物落点。」回答与 AGENTS.md 一致即配置生效。
3. 运行 `.agents/scripts/check-skills.ps1`：热区 ≤30、零盘符硬编码应 PASS。

## 1. B站 Toy（推荐：视频挂链 + 端内试玩）

1. 注册并登录 bilibili 账号（创作者权限）。
2. 按 `.agents/skills/toy/SKILL.md` 完成 CLI 登录与体检（`toy_doctor.py`）。
3. 发布：把 `交付物/<游戏名>/` 的纯净包按 toy 技能流程上传；单包 ≤1MB 红线见技能文档。
4. 视频过审拿到 BV 号后 `toy video bind` 完成详情页挂链。

## 2. Qoder Sites（原生 HTTPS + 内测权限 + 后端）

1. 注册 Qoder 账号，安装 `qoderclicn` 并 `qoderclicn login`。
2. 体检：`qoderclicn sites get_context --input "{}"` 返回 ok 且 productId 存在。
3. 按 `.agents/skills/qoder-sites-deploy/SKILL.md` 发布；默认 private，公开前自行确认权限。
4. 后端密钥只在 Qoder Sites Settings 录入，**绝不**写进仓库或 CLI 参数。

## 3. 腾讯云 COS（大体积静态托管）

1. 注册腾讯云 → 创建存储桶 → 开启「静态网站」功能。
2. `python -m pip install coscmd`。
3. 复制 `.agents/skills/cos-deploy/cos.conf.example` 为同目录 `cos.conf`，填入自己的密钥（已在 .gitignore）。
4. 体检：`coscmd -c cos.conf list /` 能列桶即通。

## 4. 微信小游戏（可选，未含在本开源版）

原生小游戏包需企业主体小游戏 AppID；本开源版仅含 Web 版（微信扫码竖屏可直玩）。移植工程与个人 AppID 不随仓库分发。

## 安全红线

- 任何密钥只进本地 `cos.conf` / 平台 Settings，不进 git、不进聊天、不进构建产物。
- 发布前跑一遍脱敏自检：默认玩家代号应为通用代号（体验官01），不得含真实姓名。
