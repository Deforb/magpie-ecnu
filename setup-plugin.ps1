$ErrorActionPreference = 'Stop'
$base = Join-Path $env:LOCALAPPDATA 'ECNU-Magpie'
$pluginPath = Join-Path $base 'plugin'
$cfg = (magpie data | Select-String '^files: ').Line.Substring(7).Trim()
$providers = Join-Path $cfg 'providers.json'
$authFile = Join-Path $cfg 'plugin-auth.json'
if (Test-Path $providers) {$provider = (Get-Content $providers -Raw | ConvertFrom-Json -AsHashtable).providers | Where-Object id -eq ecnu}
if ($provider.chat -and $provider.chat -ne 'https://chat.ecnu.edu.cn/open/api/v1') {throw 'Unexpected ECNU endpoint'}
New-Item -ItemType Directory -Force $pluginPath | Out-Null
$node = (Get-Command node.exe -ErrorAction Stop).Source
Copy-Item "$PSScriptRoot\package*.json" $pluginPath -Force
$manifest = Get-Content "$pluginPath\package.json" -Raw | ConvertFrom-Json
$manifest.main = "./index.mjs"
$manifest.files = @("*.mjs","key-dialog.ps1","panel/")
$manifest | ConvertTo-Json -Depth 8 | Set-Content "$pluginPath\package.json" -Encoding utf8NoBOM
Push-Location $pluginPath
try {
    & npm.cmd ci --ignore-scripts --no-audit --no-fund
    if ($LASTEXITCODE) {throw 'Could not install playwright-core'}
    @{node=$node} | ConvertTo-Json | Set-Content runtime.json -Encoding utf8NoBOM
    Copy-Item "$PSScriptRoot\panel" $pluginPath -Recurse -Force
    Copy-Item "$PSScriptRoot\plugin\key-dialog.ps1" $pluginPath -Force
    Copy-Item "$PSScriptRoot\plugin\*.mjs" $pluginPath -Force
} finally {Pop-Location}
$registered = (Test-Path "$cfg\plugins.json") -and ((Get-Content "$cfg\plugins.json" -Raw | ConvertFrom-Json).plugins.spec -contains $pluginPath)
if (!$registered) {
    magpie plugin add $pluginPath | Out-Null
    if ($LASTEXITCODE) { throw 'Plugin registration failed' }
} else {
    magpie plugin on $pluginPath | Out-Null
    if ($LASTEXITCODE) {throw 'Could not enable ECNU plugin'}
}
function Get-EcnuLogin {
    if (!(Test-Path $authFile)) {return}
    return (Get-Content $authFile -Raw | ConvertFrom-Json -AsHashtable).ecnu
}
$login = Get-EcnuLogin
if ($login -and $provider.key -and $login.key -cne $provider.key) {throw 'ECNU plugin and custom provider keys differ'}
if (!$login -and $provider.key) {
    $provider.key | magpie plugin login ecnu 'ChatECNU API Key' | Out-Null
    if ($LASTEXITCODE -or (Get-EcnuLogin).key -cne $provider.key) {throw 'ECNU plugin sign-in failed'}
}
if ($provider.chat) {Write-Host 'Existing custom provider detected. Verify ecnu-plugin before running switch-provider.ps1.'}
if (!(Get-EcnuLogin)) {Write-Host 'Run magpie plugin login ecnu to enter your ChatECNU key.'}
