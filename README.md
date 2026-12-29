# ChatECNU for Magpie 3.0.0

Windows 版 Magpie 本地供应商插件。模型调用沿用 `ecnu/ecnu-max` 和 Magpie 保存的 API Key。7 天额度取自独立的学校控制台登录会话，不需要安装浏览器扩展或常驻服务。

## 从 GitHub 安装（推荐）

Windows 需要 Microsoft Edge 和 Node.js 20+（确保 Magpie 能从 PATH 找到 node.exe）。在 Magpie 的插件添加入口粘贴以下地址，或使用下面的命令。已有本地版时请勿重复添加。

```text
https://github.com/Deforb/magpie-ecnu
```

```powershell
magpie plugin add https://github.com/Deforb/magpie-ecnu
magpie plugin login ecnu
```

安装后在 Magpie 中连接 ECNU，填写 ChatECNU API Key（对应第二条命令）。再到用量页完成学校认证。通过 GitHub 安装时无需运行 install.cmd，移除插件请使用 Magpie 的插件管理功能。

## 查看连接信息

打开「供应商 → ECNU」，在「连接信息」中复制 Base URL。点击 API Key 旁的「查看与复制」，在本机窗口中显示或复制密钥。默认隐藏，窗口失焦时重新隐藏，60 秒后自动关闭。复制会把完整密钥放入系统剪贴板，请留意剪贴板历史和同步设置。

面板向插件选项写入点击时间，Windows 上的插件宿主监听这个变化，通过 Magpie CLI 打开默认 ECNU 账户的密钥窗口。面板本身不接收密钥。若窗口没有弹出，或需查看特定账户，请在「用量」页对应账户的卡片上点「查看 API Key」。从远程浏览器操作时，窗口只在运行 Magpie 的 Windows 电脑上打开。

## 使用

1. 打开 Magpie 的「用量」页，在 ECNU 卡片上点「登录华师大」。一个独立的 Edge 窗口会打开学校统一认证页。请在约 85 秒内完成登录。关掉窗口表示取消，可以再次点击登录。
2. 认证成功后窗口自动关闭。插件会再次从学校读取额度，确认窗口关闭后会话仍可用。需要立即查看时点「刷新额度」。
3. 常规读取由 Magpie 发起。插件最多复用 5 分钟的有效读数，到重置时间立即失效。刷新按钮直接访问学校，不需要打开日常 Edge 窗口。登录过期后请重新认证。

命令行也可以操作。

```powershell
magpie quota action ecnu login
magpie quota action ecnu refresh
magpie quota ecnu --json
```

## 范围与数据

- 一个 Windows 用户使用一个控制台会话。请确认登录账户与模型 API Key 对应，额度按学校账户共享。换 Key 时如需切换学校账户，请再次登录华师大。
- 模型列表来自学校的 models 接口，沿用 ecnu-max、ecnu-plus、ecnu-decision、ecnu-music 四个候选。仅启用 Magpie 中选定的模型。
- 插件使用 playwright-core 和系统 Edge 打开临时浏览器窗口。独立会话只用于访问 `https://aiconsole.ecnu.edu.cn`，不读取日常浏览器配置。插件不记录登录表单、学校密码或短信验证码。
- 用量上限来自 `/ecnu/key/userkey` 的 `result.rate_limit["168hour"]`，消耗和重置时间来自 `/ecnu/key/userkey/usage` 的 `result.rate_limit_usage["168hour"]`。接口明细和密钥不写入用量缓存。
- 数据保存在 `%LOCALAPPDATA%\ECNU-Magpie\console-v3`。console.dpapi 使用 Windows 当前用户 DPAPI 加密，reading.json 记录额度和时间，login.json 记录登录状态和时间。不要分享本机的会话和安装目录。卸载脚本会清除这三个文件。

## 本地脚本安装或更新

需 Windows、PowerShell 7.5 以上、Node.js 20 以上（含 npm）、Edge 和 Magpie。安装包已锁定 playwright-core 版本。双击 install.cmd 安装到当前用户目录。首次安装后用 `magpie plugin login ecnu` 配置模型 API Key，再从 ECNU 卡片登录学校。若更新后仍未看到新按钮，可运行 `magpie provider models ecnu` 刷新模型目录并重开 Magpie。

已有 v2 原生插件时保留供应商名称、模型选择和 API Key。仅在仍使用更早的同名自定义供应商时，先通过 `magpie quota action ecnu-plugin login` 登录并验证临时供应商的模型调用和额度，再执行 `pwsh -NoProfile -File ./switch-provider.ps1`。迁移前的自定义供应商配置会使用当前用户 DPAPI 加密备份。

## 卸载与开发测试

仅限本地脚本安装的用户，双击 uninstall.cmd 可注销本地插件并删除控制台会话。已有迁移配置的用户会恢复原 API Key 直连的自定义供应商。安装文件和加密备份保留。若只需清除本机登录状态，可关闭独立登录窗口并删除上面列出的三个会话文件。

运行 `node --test plugin.test.mjs quota.test.mjs` 检查用量字段、重定向、缓存、模型鉴权和流式转发。测试使用本地模拟数据。

## 许可与声明

本项目为第三方插件，与华东师范大学无官方隶属关系。代码采用 [MIT 许可](LICENSE)。插件图标取自[华东师范大学官网](https://www.ecnu.edu.cn/images/favicon.ico)，仅用于识别服务，相关权利归原权利人所有，不适用 MIT 许可。
