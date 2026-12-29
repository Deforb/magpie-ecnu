$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$key = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($key)) { exit 1 }
$form = [Windows.Forms.Form]::new()
$form.Text = 'ECNU · API Key'
$form.StartPosition = 'CenterScreen'
$form.ClientSize = [Drawing.Size]::new(474,134)
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.Font = [Drawing.Font]::new('Microsoft YaHei UI',10)
$form.TopMost = $true
$field = [Windows.Forms.TextBox]::new()
$field.SetBounds(16,18,442,28)
$field.ReadOnly = $true
$field.ShortcutsEnabled = $false
$field.UseSystemPasswordChar = $true
$field.Text = $key
$hint = [Windows.Forms.Label]::new()
$hint.SetBounds(16,68,224,52)
$hint.Text = '请勿将密钥分享给他人'
$toggle = [Windows.Forms.Button]::new()
$toggle.SetBounds(246,60,90,36)
$toggle.Text = '显示'
$copy = [Windows.Forms.Button]::new()
$copy.SetBounds(346,60,112,36)
$copy.Text = '复制密钥'
function Hide-EcnuKey {
    $field.UseSystemPasswordChar = $true
    $toggle.Text = '显示'
}
$toggle.Add_Click({
    if (!$field.UseSystemPasswordChar) { Hide-EcnuKey; return }
    $field.UseSystemPasswordChar = $false
    $toggle.Text = '隐藏'
})
$copy.Add_Click({
    try {
        [Windows.Forms.Clipboard]::SetText($key)
        $hint.Text = '密钥已复制到系统剪贴板'
    } catch { $hint.Text = '复制失败，请重试' }
})
$form.Add_Deactivate({ Hide-EcnuKey })
$form.Controls.AddRange(@($field,$toggle,$copy,$hint))
$form.ActiveControl = $toggle
$timer = [Windows.Forms.Timer]::new()
$timer.Interval = 60000
$timer.Add_Tick({ $form.Close() })
$timer.Start()
try { [void]$form.ShowDialog() }
finally { $timer.Dispose(); $form.Dispose() }
