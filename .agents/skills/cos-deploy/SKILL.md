---
name: "cos-deploy"
description: "Deploy static HTML websites to Tencent Cloud COS. Invoke when user wants to upload/upload/host a webpage to Tencent Cloud COS."
---

# COS 网页部署技能（开源通用版）

将静态 HTML 网页部署到腾讯云 COS（对象存储）。**本技能不含任何凭据**：首次使用请按 `DEPLOY.md` 注册自己的腾讯云账号并生成 `cos.conf`。

## 重要提醒

- COS 按存储量和请求次数计费，免费额度足够个人使用
- **文件夹和文件名请使用英文/拼音**，不要用中文
- 首次部署需要配置存储桶的静态网站功能
- **禁止覆盖已有文件夹**：部署新版必须使用新文件夹名；如需更新旧目录，先确认用户意图并征得明确同意
- **部署临时目录使用相对路径**：统一 `netlify-deploy/temp/`（`Join-Path (Get-Location) ...` 解析），禁止硬编码绝对路径
- **Git Bash 下必须关闭 MSYS 路径转换**：执行 coscmd 前 `export MSYS_NO_PATHCONV=1`（PowerShell 无此问题）

## 前置要求

1. `python -m pip install coscmd`
2. 复制本目录 `cos.conf.example` 为 `cos.conf`，填入**你自己的** secret_id / secret_key / bucket / region（切勿提交进 git）

## 运行时路径解析（每次部署前执行）

```powershell
$skillDir = Join-Path (Get-Location) '.agents\skills\cos-deploy'
$cosConf = Join-Path $skillDir 'cos.conf'
$coscmd = (Get-Command coscmd -ErrorAction SilentlyContinue).Source
if (-not $coscmd) {
    $coscmd = (Get-ChildItem "$env:LOCALAPPDATA" -Recurse -Filter 'coscmd.exe' -ErrorAction SilentlyContinue | Select-Object -First 1).FullName
}
if (-not $coscmd) { Write-Error '未找到 coscmd，请先运行: python -m pip install coscmd'; return }
```

## 部署步骤

1. **整理网页**：在 `netlify-deploy/temp/<英文文件夹名>/` 放好 HTML。
2. **防覆盖检查**：`& $coscmd -c $cosConf list /<目标文件夹名>/`；有文件则停止并建议新文件夹名。
3. **逐文件上传**（避免 `-r` 递归嵌套）：

```powershell
$base = Join-Path (Get-Location) 'netlify-deploy\temp\<文件夹名>'
$files = Get-ChildItem "$base\*.html"
foreach ($f in $files) {
    & $coscmd -c $cosConf upload $f.FullName "/<文件夹名>/$($f.Name)"
}
```

## 常用命令

| 操作 | 命令 |
|------|------|
| 检查目标路径 | `& $coscmd -c $cosConf list /路径/` |
| 上传单个文件 | `& $coscmd -c $cosConf upload 本地路径 /远程路径` |
| 删除文件 | `& $coscmd -c $cosConf delete /远程路径 -f` |

## 访问格式

`http://<你的域名>/<文件夹名>/index.html`（COS 静态网站需带完整 `/index.html` 路径；未绑域名时用桶默认静态域名）。
