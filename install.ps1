#requires -Version 7.5
$ErrorActionPreference='Stop'
Get-Command magpie -ErrorAction Stop |Out-Null
$node = (Get-Command node.exe -ErrorAction Stop).Source
if ([int](& $node -p 'process.versions.node.split(".")[0]') -lt 20) {throw 'Node.js 20+ required'}
Get-Command npm.cmd -ErrorAction Stop | Out-Null
& "$PSScriptRoot\setup-plugin.ps1"
Write-Host 'Sign in to the school from the ECNU card in Magpie, or run magpie quota action ecnu login.'
Write-Host 'To check the balance immediately, run magpie quota action ecnu refresh.'
