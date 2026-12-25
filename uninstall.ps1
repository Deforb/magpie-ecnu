#requires -Version 7.5
$ErrorActionPreference='Stop'
$base = Join-Path $env:LOCALAPPDATA 'ECNU-Magpie'
$pluginPath = Join-Path $base 'plugin'
$cfg = (magpie data | Select-String '^files: ').Line.Substring(7).Trim()
if (Test-Path "$cfg\providers.json") {$entry = (Get-Content "$cfg\providers.json" -Raw | ConvertFrom-Json).providers | Where-Object id -eq ecnu}
$registered = (Test-Path "$cfg\plugins.json") -and ((Get-Content "$cfg\plugins.json" -Raw | ConvertFrom-Json).plugins.spec -contains $pluginPath)
if ($registered) {
    if ($entry -and !$entry.chat -and !$entry.key) {
        & "$PSScriptRoot\switch-provider.ps1" -RestoreCustom
    }
    magpie plugin rm $pluginPath | Out-Null
    if ($LASTEXITCODE) {throw 'Plugin removal failed'}
}
# 清除本插件的独立会话和读数，保留迁移前加密备份。
$state = Join-Path $base 'console-v3'
if ((Test-Path $state) -and !(Get-Item $state).LinkType -and !(Get-Item $base).LinkType) {
    foreach ($name in 'console.dpapi','reading.json','login.json') {
        $file = Join-Path $state $name
        if (Test-Path -LiteralPath $file -PathType Leaf) { Remove-Item -LiteralPath $file }
    }
}
Write-Host "Plugin and console session removed. Local package and backups retained in $base."

