<#
.SYNOPSIS
  Workspace skill admission & architecture guardrail check (Hot Zone <= 30, Cold Vaults, Junction, Docs).
.USAGE
  powershell -NoProfile -ExecutionPolicy Bypass -File ./.agents/scripts/check-skills.ps1
#>
param(
    [int]$MaxHotSkills = 30,
    [int]$MaxAgentsLines = 80
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$utf8 = New-Object System.Text.UTF8Encoding($false)
$failures = New-Object System.Collections.Generic.List[string]
$warnings = New-Object System.Collections.Generic.List[string]

Write-Output "=== GameDev Workspace Skill & Guardrail Check ==="
Write-Output "Root resolved dynamically (portable relative check)"

# 1. Hot Zone count & SKILL.md frontmatter check
$hotRoot = Join-Path $root '.agents\skills'
$hotDirs = @(Get-ChildItem $hotRoot -Directory -ErrorAction SilentlyContinue | Sort-Object Name)
$hotCount = $hotDirs.Count

if ($hotCount -gt $MaxHotSkills) {
    $failures.Add("Hot Zone overflow: $hotCount skills > cap $MaxHotSkills. Demote low-frequency skills to Cold Vault before adding new ones.")
}

$missingSkillMd = @()
$badFrontmatter = @()
foreach ($d in $hotDirs) {
    $sm = Join-Path $d.FullName 'SKILL.md'
    if (-not (Test-Path $sm)) {
        $missingSkillMd += $d.Name
        continue
    }
    $txt = [System.IO.File]::ReadAllText($sm, $utf8)
    if ($txt -notmatch '(?ms)^---\r?\n.*?^name:\s*\S+.*?^description:.*?^---') {
        $badFrontmatter += $d.Name
    }
}
if ($missingSkillMd.Count -gt 0) {
    $failures.Add("Hot Zone directories missing SKILL.md: $($missingSkillMd -join ', ')")
}
if ($badFrontmatter.Count -gt 0) {
    $failures.Add("Hot Zone SKILL.md missing valid name/description frontmatter: $($badFrontmatter -join ', ')")
}
Write-Output "[Hot Zone] count=$hotCount / $MaxHotSkills | missingSKILL=$($missingSkillMd.Count) | badFrontmatter=$($badFrontmatter.Count)"

# 2. Workbuddy Junction check (optional in open-source clone; enforce sync if present)
$wbRoot = Join-Path $root '.workbuddy\skills'
if (-not (Test-Path $wbRoot)) {
    Write-Output "[Junction] .workbuddy/skills not present (optional in open-source clone)."
} else {
    $wbItem = Get-Item $wbRoot -Force
    $wbDirs = @(Get-ChildItem $wbRoot -Directory -ErrorAction SilentlyContinue)
    $isLink = ($wbItem.LinkType -in @('Junction', 'SymbolicLink'))
    if (-not $isLink) {
        $warnings.Add(".workbuddy/skills is not a Junction/SymbolicLink (LinkType=$($wbItem.LinkType)). Ensure no manual duplicate copies.")
    }
    if ($wbDirs.Count -ne $hotCount) {
        $failures.Add(".workbuddy/skills count ($($wbDirs.Count)) != .agents/skills count ($hotCount).")
    }
    Write-Output "[Junction] LinkType=$($wbItem.LinkType) | WorkbuddyCount=$($wbDirs.Count) | Match=$($wbDirs.Count -eq $hotCount)"
}

# 3. Cold Vaults inventory (0 context cost)
$coldName = [string]([char]0x6280) + [char]0x80FD + [char]0x5E93  # 技能库
$coldRoot = Join-Path $root $coldName
if (Test-Path $coldRoot) {
    $vaults = @(Get-ChildItem $coldRoot -Directory | Sort-Object Name)
    foreach ($v in $vaults) {
        $cnt = @(Get-ChildItem $v.FullName -Recurse -Filter 'SKILL.md' -ErrorAction SilentlyContinue).Count
        Write-Output "[Cold Vault] $($v.Name) | skills=$cnt (0 context overhead)"
    }
} else {
    $warnings.Add("Cold Vault directory not found.")
}

# 4. Core docs checks (AGENTS.md <= 80 lines, 0 drive letters, 0 broken relative links)
$agentsMd = Join-Path $root 'AGENTS.md'
$agentsLines = ([System.IO.File]::ReadAllLines($agentsMd, $utf8)).Count
if ($agentsLines -gt $MaxAgentsLines) {
    $failures.Add("AGENTS.md has $agentsLines lines (exceeds limit $MaxAgentsLines).")
}

$docFiles = @()
$docFiles += Get-ChildItem -File $root -Filter '*.md'
$docFiles += Get-ChildItem -File (Join-Path $root '.agents') -Filter '*.md' -ErrorAction SilentlyContinue
$docFiles += Get-ChildItem -File (Join-Path $root '.agents\rules') -Filter '*.md' -ErrorAction SilentlyContinue
$kgcDir = Join-Path $root '.agents\skills\knowledge-game-craft'
if (Test-Path $kgcDir) {
    $docFiles += Get-ChildItem -File $kgcDir -Recurse -Filter '*.md'
}

$driveHits = @()
$brokenLinks = @()
foreach ($f in $docFiles) {
    $raw = [System.IO.File]::ReadAllText($f.FullName, $utf8)
    $rel = $f.FullName.Substring($root.Length + 1)
    if ([regex]::IsMatch($raw, '[A-Za-z]:\\')) {
        $driveHits += $rel
    }
    foreach ($m in [regex]::Matches($raw, '\[[^\]]+\]\(([^)]+)\)')) {
        $target = $m.Groups[1].Value -replace '#.*$', ''
        if ($target -and $target -notmatch '^(https?://|mailto:|file://)') {
            $resolved = Join-Path $f.DirectoryName $target
            if (-not (Test-Path $resolved)) {
                $brokenLinks += "${rel} -> ${target}"
            }
        }
    }
}
if ($driveHits.Count -gt 0) {
    $failures.Add("Hardcoded drive letter found in: $($driveHits -join ', ')")
}
if ($brokenLinks.Count -gt 0) {
    $failures.Add("Broken relative links: $($brokenLinks -join '; ')")
}
Write-Output "[Docs] checked=$($docFiles.Count) | AGENTS.md=${agentsLines}/${MaxAgentsLines} lines | driveHits=$($driveHits.Count) | brokenLinks=$($brokenLinks.Count)"

# 5. Guard against third-party installer pollution at root
foreach ($forbidden in @('package.json', 'node_modules', 'CLAUDE.md', 'GEMINI.md')) {
    if (Test-Path (Join-Path $root $forbidden)) {
        $warnings.Add("Unexpected root artifact detected: $forbidden (check if a third-party installer polluted workspace root).")
    }
}

Write-Output "=== Summary ==="
if ($warnings.Count -gt 0) {
    foreach ($w in $warnings) { Write-Output "WARN: $w" }
}
if ($failures.Count -gt 0) {
    foreach ($e in $failures) { Write-Output "FAIL: $e" }
    exit 1
} else {
    Write-Output "PASS: All workspace skill & architecture guardrails satisfied."
    exit 0
}
