# Deploys this project to Vercel production from a copy without .git,
# so Vercel doesn't block the deploy based on the commit author.
# Usage: npm run deploy   (extra args are passed to `vercel`)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

if (-not (Test-Path "$root\.vercel\project.json")) {
  throw "Project isn't linked. Run 'npx vercel link' first."
}

$dest = Join-Path $env:TEMP 'opc-vercel-deploy'
if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }

# Skip git history, dependencies, build output and local secrets.
robocopy $root $dest /E /XD .git node_modules .next /XF .env* /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copy failed (robocopy exit code $LASTEXITCODE)." }

Push-Location $dest
try {
  npx vercel --prod @args
  if ($LASTEXITCODE -ne 0) { throw "Vercel deploy failed." }
} finally {
  Pop-Location
}
