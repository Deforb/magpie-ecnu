# 只替换 Magpie 中的 ECNU 配置块，保留其余设置和路由引用。
param([switch]$RestoreCustom)
$ErrorActionPreference='Stop'
$cfg = (magpie data | Select-String '^files: ').Line.Substring(7).Trim()
$path = Join-Path $cfg 'providers.json'
$base = Join-Path $env:LOCALAPPDATA 'ECNU-Magpie'
$old = [IO.File]::ReadAllText($path)
$matchesFound = [regex]::Matches($old,'(?ms)^    \{\r?\n      "id": "ecnu",.*?^    \}(?=,?\r?\n)')
if ($matchesFound.Count -ne 1) {throw 'Expected a single ECNU provider block'}
$block = $matchesFound[0]
$p = $block.Value | ConvertFrom-Json -AsHashtable -DateKind String
$auth = (Get-Content "$cfg\plugin-auth.json" -Raw | ConvertFrom-Json -AsHashtable).ecnu
if ($auth.type -ne 'api' -or !$auth.key) {throw 'Plugin sign-in required'}
$url = 'https://chat.ecnu.edu.cn/open/api/v1'
if ($RestoreCustom) {
    if ($p.chat -or $p.key) {throw 'Custom provider already present'}
    $p.key = $auth.key
    $p.chat = $url
    $p.baseAPI = 'chat'
} else {
    if ($p.key -cne $auth.key -or $p.chat -ne $url -or $p.baseAPI -ne 'chat') {throw 'Unexpected ECNU account or endpoint'}
    if ($p.balanceURL -and $p.balanceURL -ne 'http://127.0.0.1:18765/quota') {throw 'Other balance settings detected'}
    if ($p['keys'] -or $p.anthropic -or $p.responses) {throw 'Multiple endpoints or accounts detected'}
    $snapshot = Get-Content "$base\console-v3\reading.json" -Raw | ConvertFrom-Json
    if ($snapshot.limit -le 0 -or $snapshot.time -lt ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()-900000)) {throw 'Sign in to ChatECNU and refresh quota first'}
    $pluginQuota = magpie quota ecnu-plugin --json | ConvertFrom-Json
    if ($LASTEXITCODE -or $pluginQuota.kind -ne 'subscription' -or $pluginQuota.windows[0].limit -ne $snapshot.limit) {throw 'Check the plugin quota before switching'}
    $backup = Join-Path $base ('ecnu-before-' + (Get-Date -Format 'yyyyMMddHHmmssfff') + '.dpapi')
    ConvertFrom-SecureString (ConvertTo-SecureString $block.Value -AsPlainText -Force) | Set-Content $backup
    $p.key=''
    foreach ($name in 'chat','baseAPI','balanceURL','balancePath','balanceToken','quotaGroups') {$p.Remove($name)}
}
$p.edited = [DateTime]::UtcNow.ToString('o')
$replacement = (($p|ConvertTo-Json -Depth 64) -split '\r?\n' | ForEach-Object {'    '+$_}) -join "`n"
$new = $old.Substring(0,$block.Index)+$replacement+$old.Substring($block.Index+$block.Length)
$check = $new | ConvertFrom-Json -AsHashtable -DateKind String
if (($check.providers | Where-Object id -eq ecnu).key -cne $p.key) {throw 'Provider validation failed'}
$tmp = $path + '.' + [guid]::NewGuid().ToString('N') + '.tmp'
try {
    [IO.File]::WriteAllText($tmp,$new)
    if ([IO.File]::ReadAllText($path) -cne $old) {throw 'Provider file changed during migration'}
    [IO.File]::Replace($tmp,$path,[NullString]::Value)
} finally {
    if (Test-Path $tmp) {Remove-Item -LiteralPath $tmp}
}



