# ENGINE-SDXL-ADMIN-SMOKE-PACKET - builds the exact reviewed engine tree outside the repo and verifies it.
# Usage (PowerShell, any folder):  powershell -ExecutionPolicy Bypass -File make-bundle.ps1 -Repo "\\GT1_MEGA\d\Antigravity\AIMaster" -Out "C:\FMS-SDXL-SMOKE"
# Read-only for the repo (git archive / hash only). Writes only under -Out. No npm, no build, no network.
param(
  [Parameter(Mandatory = $true)][string]$Repo,
  [string]$Out = "C:\FMS-SDXL-SMOKE"
)
$ErrorActionPreference = "Stop"
$Base = "1aad180b9265adfdb74ad6aecce779c4facc2a6a"
$WantTree = "375efda5f7f8b5bdf1172f59e3ed8af550897965"
$WantPatch = "366c4917aa926c182e2054cd16f7c022cd46cc12aa5c02b1195390afeee35a08"
$Patch = Join-Path $Repo "free-music-studio\docs\patches\20261128-engine-092-image-family-contract.patch"

if ((Get-FileHash -Algorithm SHA256 $Patch).Hash.ToLower() -ne $WantPatch) { throw "PATCH_SHA_MISMATCH" }
if (Test-Path (Join-Path $Out "bundle")) { throw "OUT_EXISTS: remove $Out\bundle first (only this folder is ours)" }
New-Item -ItemType Directory -Force (Join-Path $Out "bundle") | Out-Null
$tar = Join-Path $Out "base.tar"
git -C $Repo -c core.autocrlf=false archive --format=tar -o $tar $Base free-music-studio/engine
if ($LASTEXITCODE -ne 0) { throw "ARCHIVE_FAILED" }
tar.exe -xf $tar -C (Join-Path $Out "bundle")
Remove-Item $tar
$eng = Join-Path $Out "bundle\free-music-studio\engine"
# apply in a throwaway repo with autocrlf off so bytes stay LF, then hash the tree
Push-Location (Join-Path $Out "bundle")
git init -q
git config core.autocrlf false
git apply -p1 $Patch
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "APPLY_FAILED" }
Pop-Location
Push-Location $eng
git init -q
git config core.autocrlf false
git add -A
$tree = (git write-tree).Trim()
Remove-Item -Recurse -Force .git
Pop-Location
Remove-Item -Recurse -Force (Join-Path $Out "bundle\.git")
if ($tree -ne $WantTree) { throw "TREE_MISMATCH got=$tree want=$WantTree" }
"BUNDLE_OK tree=$tree engine=$eng"
