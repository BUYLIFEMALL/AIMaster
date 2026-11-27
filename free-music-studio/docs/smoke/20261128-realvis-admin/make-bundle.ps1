# ENGINE-REALVIS-ADMIN-SMOKE-PACKET - builds the reviewed candidate engine tree 495269a3 outside the repo.
# Usage: powershell -ExecutionPolicy Bypass -File make-bundle.ps1 -Repo "\\GT1_MEGA\d\Antigravity\AIMaster" -Out "C:\FMS-REALVIS-SMOKE"
# Repo: read only (git archive + hash-object). No git init, no .git created or deleted, nothing deleted anywhere.
# Out must not exist yet. No npm, no build, no network, no driver change.
param(
  [Parameter(Mandatory = $true)][string]$Repo,
  [string]$Out = "C:\FMS-REALVIS-SMOKE"
)
$ErrorActionPreference = "Stop"
$Base = "78dfe39bb58bf4ea8b659b6c60aedceb6d93dcea"   # engine tree 375efda5 (SDXL-Lightning release candidate)
$WantPatch = "4a988a5af1efb5d71d8f45ccfa1181c65c293f0b88fc1f98e762a67a2b307f69"
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Patch = Join-Path $Repo "free-music-studio\docs\patches\20261128-engine-sdxl-realvis-animagine-data.patch"
$Manifest = Join-Path $Here "tree-495269a3.blobs.txt"

if (Test-Path $Out) { throw "OUT_EXISTS: choose a new -Out folder (this script never deletes anything)" }
if ((Get-FileHash -Algorithm SHA256 $Patch).Hash.ToLower() -ne $WantPatch) { throw "PATCH_SHA_MISMATCH" }
New-Item -ItemType Directory $Out | Out-Null
$zip = Join-Path $Out "base-78dfe39bb-engine.zip"
# autocrlf off: otherwise git archive writes CRLF and the LF patch does not apply
git -C $Repo -c core.autocrlf=false archive --format=zip -o $zip $Base free-music-studio/engine
if ($LASTEXITCODE -ne 0) { throw "ARCHIVE_FAILED" }
$root = Join-Path $Out "bundle"
Expand-Archive -Path $zip -DestinationPath $root
# git apply outside any repository behaves like patch(1); autocrlf off so bytes stay LF
Push-Location $root
git -c core.autocrlf=false apply -p1 $Patch
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { throw "APPLY_FAILED" }
# resolve to the real full path so relative paths cut correctly even when -Out is a short (8.3) path
$eng = (Get-Item (Join-Path $root "free-music-studio\engine")).FullName
# verify every file against the manifest (blob id + path), and no extra / missing files
$want = @{}
foreach ($line in Get-Content $Manifest) { if ($line) { $p = $line.Split(" ", 2); $want[$p[1]] = $p[0] } }
$have = Get-ChildItem -Recurse -File $eng | ForEach-Object { $_.FullName.Substring($eng.Length + 1).Replace("\", "/") }
$bad = @()
foreach ($rel in $have) {
  if (-not $want.ContainsKey($rel)) { $bad += "EXTRA $rel"; continue }
  $b = (git hash-object --no-filters (Join-Path $eng $rel)).Trim()
  if ($b -ne $want[$rel]) { $bad += "BLOB $rel $b" }
}
foreach ($rel in $want.Keys) { if ($have -notcontains $rel) { $bad += "MISSING $rel" } }
if ($bad.Count) { $bad | Select-Object -First 10; throw "TREE_MISMATCH ($($bad.Count))" }
"BUNDLE_OK files=$($have.Count) tree=495269a3c79a5c6ee542036e0b8a7c3fae35ca43 engine=$eng"
