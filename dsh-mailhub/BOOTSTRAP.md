# dsh-mailhub · 安装、验证与排错

> 本文回答**怎么做**。日常用法看 [README.md](README.md)，为什么这么设计看 [ADR.md](ADR.md)。
> 验证基线：**0.1.0 / 2026-12-24 / DSH 0.3.0-rc.5 / Python 3.12.10 / Windows**。

| 文档 | 回答什么 | 什么时候看 |
|---|---|---|
| [README.md](README.md) | 怎么用、授权方式、工具、行为约定 | 使用前 |
| BOOTSTRAP.md（本文件） | 安装、更新通道、验证命令、排错 | 换机器、升级、出问题时 |
| [ADR.md](ADR.md) | 关键决策、代价、被否决的方案 | 改代码前 |

## 0. 更新通道（改了什么要重启？）

| 改了什么 | 怎么生效 | 用户要做什么 |
|---|---|---|
| `lib/client.js`（设置面板） | `dsh-client-hmr` 每 500ms 轮询 → 页面重执行 bundle | 存盘即可，无需重启（前提：插件已加载过） |
| `lib/index.js`（宿主半） | `dsh-hmr` 的 `root` watcher → 模块热替换 | 已配 `hmr.root` 后存盘即可 |
| `lib/mailhub.py`、`providers.json` | 每次工具调用/路由都重新起 Python 进程读文件 | 存盘即生效，无需重启 |
| `cordis.patch.yml` 的 `config:` | 精确路径 watchConfig → recompose 该行 | 存盘即可（config 变更重启宿主插件后生效） |
| `package.json` 的 `exports`/`main`/`dsh.*`/`version`、**首次新增 bundle** | profile reconcile / 首次加载 | **完全退出 DSH 再打开一次**（关窗口只是缩到托盘） |

## 1. 安装

### 1.1 本仓库开发机（link:）

```powershell
& "C:\dsh\dw-plugin\install.ps1" -Only dsh-mailhub
```

它读仓库根 `list.json` 的条目，把 `link:C:\dsh\dw-plugin\dsh-mailhub` 加进 `desktop` profile 的依赖与 bundle 列表。**不要**手工改 profile `package.json` 绕过它。

### 1.2 别人 / 其它机器（GitHub 子目录）

在 DSH **插件 → 添加插件**填（或 `dsh web` 用命令行）：

```text
github:mengfanchun2017/dshwp-plugin#path:/dsh-mailhub
```

```powershell
dsh plugin --profile web add 'github:mengfanchun2017/dshwp-plugin#path:/dsh-mailhub'
```

- monorepo 必须带 `#path:/dsh-mailhub`；安装后**完全退出 DSH 再打开一次**。
- 前提：Windows + `python`（3.9+，带 tkinter）。本机验证 Python 3.12.10；`python` 不在 PATH 时在插件行 config 写 `pythonPath`。
- 未发 npm、未提供 tarball（纯 JS + Python 标准库，无构建步骤、无第三方依赖）。

### 1.3 插件市场

收录进 awesome-dsh-plugin 后，dshmarket 的目录会自动出现 `dsh-mailhub`（显示名 `Mmailhub`）：**插件 → 插件市场 / 发现** → 搜 `dsh-mailhub` / `多邮箱本地收发` → 安装。收录 PR 与状态见仓库根文档 / PR 页面。

## 2. 文件与配置

| 文件 | 作用 |
|---|---|
| `package.json` | 包名 `dsh-mailhub`；`dsh.bundle.patch` + `dsh.client`；exports `.`/`./client`/`./locale/*.json`/`./icon` |
| `cordis.patch.yml` | 插入宿主行 `id: dsh-mailhub` / `name: dsh-mailhub` |
| `lib/index.js` | 宿主：9 个 `mailhub_*` 工具 + 6 条 `/api/dsh-mailhub/*` 同源路由 |
| `lib/client.js` | 浏览器：在 `settings.section` 注册 `Mmailhub` 面板（id `mailhub`, order 204）；无侧边栏入口（刻意，不在侧栏重复） |
| `lib/mailhub.py` | 本地邮箱助手：Windows 凭据管理器、IMAP/SMTP、账号元数据、tkinter 录入窗口、迁移 |
| `providers.json` | 10 个服务商预设（163/126/Yeah/QQ/Gmail/Outlook/iCloud/Yahoo/阿里企业邮箱/自定义），含授权说明 |
| `locale/*.json` | 插件管理页显示名 `Mmailhub` 与描述 |
| `README.md` / `BOOTSTRAP.md` / `ADR.md` | 怎么用 / 怎么做 / 为什么 |
| `test/host-smoke.mjs` `test/client-smoke.mjs` `test/test_mailhub.py` | 离线烟测：host 4 + client 5 + Python 11 = 20 条 |

可选 config（profile 的 `dsh-mailhub` 行 `config:`）：

```yaml
    - id: dsh-mailhub
      name: dsh-mailhub
      config:
        dataDir: 'D:/mailhub-data'     # 可选；默认 <仓库>\..\data-mailhub = C:\dsh\data-mailhub
        pythonPath: 'C:/Python312/python.exe'   # 可选；默认 PATH 的 python
        draftTtlMinutes: 30            # 可选 1–240
```

默认数据目录由插件位置推导：`C:\dsh\dw-plugin\dsh-mailhub\lib` → 上三级 `C:\dsh` → `data-mailhub`。

## 3. 验证

### 3.1 离线测试（本机 DSH 自带 Node + 系统 Python）

```powershell
$node = "$env:USERPROFILE\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
& $node --test "C:\dsh\dw-plugin\dsh-mailhub\test\host-smoke.mjs" "C:\dsh\dw-plugin\dsh-mailhub\test\client-smoke.mjs"
# 期望：tests 10 / pass 10 / fail 0

$env:PYTHONIOENCODING='utf-8'
python -X utf8 "C:\dsh\dw-plugin\dsh-mailhub\test\test_mailhub.py"
# 期望：Ran 11 tests ... OK
```

Python 测试与 host 烟测使用唯一自测凭据前缀（`dsh-mailhub-selftest-<pid>:` / `dsh-mailhub-smoke-<pid>:`）和临时数据目录，**不会读写真实 `dsh-mailhub:` / `dsh-mail163` 凭据**，测试后删除。

### 3.2 运行时（无需重启即可看 live 注册；本次 2026-12-24 实测）

- Host `Config.listConfigs(name: "dsh-mailhub")` → 条目 `include:dsh-mailhub`（`status: absent` 表示无 Config schema，正常；条目在即宿主已加载）。
- Host `Tool.listTools` → 出现 `mailhub_setup/status/folders/list/read/prepare_send/send/set_default/remove_account` 9 个工具。
- Client `Slots.listSubTree(root: "settings.section")` → occupants 含 `{registrant: "dsh-mailhub", id: "mailhub", order: 204, active: true}`。
- 本次实测：`dsh-mailhub` 安装后无需重启宿主即出现在 live 树（bundle reconcile）；已通过 CLI 把旧 `dsh-mail163` 真实凭据迁移到 `C:\dsh\data-mailhub`，`status --verify` 对 163 的 **IMAP 与 SMTP 均登录成功**；旧凭据目标已按迁移参数清理。

### 3.3 手工端到端

1. 设置 → Mmailhub：初始显示 0 个邮箱（或检测到旧凭据的迁移提示）。
2. 点「添加邮箱」→ 本机窗口：选预设/自动识别、填邮箱、填授权码 → 「保存到本机」。
3. 面板显示 1 个邮箱、默认徽章、未验证；点「验证登录」→ 成功显示已验证 + 时间。
4. 再添加第二个邮箱（不同服务商/地址），点「设为默认」切换；统计更新。
5. 点一条的「编辑」，只改备注并留空授权码 → 保存成功且凭据保留；验证结果会清空（服务器配置可能变了）。
6. 删除 → 两步确认 → 邮箱消失，且 Windows 凭据管理器里 `dsh-mailhub:<该邮箱>` 消失。
7. 发信：`mailhub_prepare_send` 带 `account` → 预览显示正确发件邮箱；`mailhub_send(confirm=false/缺省)` 不发送；`confirm=true` 才发送。
8. Windows 凭据管理器（`cmdkey /list`）能看到 `Target: dsh-mailhub:<email>`；`C:\dsh\data-mailhub\accounts.json` 中**没有**授权码。

### 3.4 只看凭据是否写入（不显示密钥）

```powershell
python -X utf8 -c "import sys; sys.path.insert(0, r'C:\dsh\dw-plugin\dsh-mailhub\lib'); import mailhub; item=mailhub.cred_read('dsh-mailhub:your@example.com'); print('present:', bool(item), 'user:', item[0] if item else '-')"
```

## 4. 排错

| 现象 | 先查什么 | 处理 |
|---|---|---|
| 设置里没有 Mmailhub | profile 是否包含 `dsh-mailhub`；live Slots 里 `id: mailhub` 是否 active；`package.json` 是否导出 `./client` | 首次新增 bundle 要完全退出再开；看 client bundle 是否加载错误 |
| 设置里没有 Mmailhub | profile 是否包含 `dsh-mailhub`；live Slots 里 `id: mailhub` 是否 active；`package.json` 是否导出 `./client` | 首次新增 bundle 要完全退出再开；看 client bundle 是否加载错误 |
| 设置里能看到 Mmailhub，点开后整页空白、什么都不显示 | Client Slots 里 `id: mailhub` 是否 `active: false`（渲染抛错被 SlotErrorBoundary 判错 abdicate）；`client.js` 的 factory 是否 `let React = require('react')`（只写 `let React = null` 会报 `Cannot read properties of null (reading 'useState')`） | 补上 `require('react')`；client.js 改动由 dsh-client-hmr 自动重执行，不用重启；回归测试 `test/client-smoke.mjs` 已覆盖 |
| 点「添加邮箱」没弹窗 | Python 是否有 `pythonw`（旧安装器/精简 Python 可能只有 `python.exe`）；启动 stderr | 在插件目录手动 `python -X utf8 lib\mailhub.py setup` 看报错；或设环境变量 `DSH_MAILHUB_PYTHONW` 指向 pythonw；只影响录入窗口，不影响工具 |
| 点保存报「无法识别服务商」 | 邮箱域名不在 `providers.json` 的 `domains` | 手动在窗口里选对应服务商，或选「自定义 IMAP/SMTP」并填服务器/端口/加密 |
| 验证失败 / IMAP 登录被拒 | checks 里的 IMAP/SMTP 原始信息；是否填的是**授权码/应用专用密码**而不是登录密码；邮箱网页端是否开启 IMAP/SMTP；服务商是否强制 OAuth2 | 按邮箱服务商网页重新生成授权码；Outlook/Microsoft 365 多数账号需 OAuth2，本插件 0.1.0 不支持 |
| 某条显示「凭据缺失」 | Windows 凭据管理器里是否还有 `dsh-mailhub:<email>`（被手工删了/换机器） | 点「编辑」重新输入授权码保存；或删除后重新添加 |
| 出现了旧黄色迁移卡片 | `dsh-mail163` 旧凭据仍存在且该邮箱不在新账号里 | 点「迁移旧凭据」；或 CLI `python -X utf8 lib\mailhub.py migrate-legacy --remove-legacy`；迁移后旧目标被删除，无需重输 |
| 换了机器后面板空白 | Windows 凭据管理器默认不跨设备漫游；`accounts.json` 也不进 Git/同步 | 在新机器重新「添加邮箱」，或自行用机构方式管理凭据；不要拷贝 `accounts.json` 当作完整迁移（它不含授权码） |
| 发信被拒 | `mailhub_send` 返回的 SMTP 原始信息；是否 `confirm: true`；草稿是否过期（默认 30 分钟） | 重新 `mailhub_prepare_send` 生成新预览并确认；检查发件邮箱 SMTP/授权码 |
| 普通 curl 401/403 | 本插件路由要求同源 cookie/JSON + 同源 `Origin` | 正常；用设置面板操作，不要为调试关 auth |
| 升级后设置面板消失/加载失败 | `dsh-market`/DSH 版本；`cordis_inspect` 看 client bundle | 看 DSH 客户端控制台/日志；确认 `dsh.client.inject` 所列官方包存在（与 dsh-gitok 相同清单） |

日志前缀：宿主侧 Python 错误由工具返回 `{ok:false,error}`；需要堆栈时设环境变量 `DSH_MAILHUB_DEBUG=1` 后手动运行 Python 子命令。授权码永远不应出现在日志/返回值中。

## 5. 卸载与数据

1. 先在面板删除或备份需要保留的草稿；`C:\dsh\data-mailhub` 不进 Git。
2. 从 profile 移除包：`dsh plugin --profile desktop remove dsh-mailhub`（本机可再用 install.ps1 生态；未装 `dsh` 命令时用完整路径）。
3. 删除账号时面板/`mailhub_remove_account(confirm=true)` 会删除对应 Windows 凭据；**卸载插件本身不会自动删除凭据**（`dsh-mailhub:<email>`），需要时在 Windows 凭据管理器手工删除，或卸载前逐条删除邮箱。
4. 删 `C:\dsh\data-mailhub` 前备份 `accounts.json` / `drafts/`（可能含待发邮件原文）。
5. 仓库根 `list.json` 的 `dsh-mailhub` 条目、README 目录行；本机 `hmr.root` 若显式列了插件目录则一并移除（默认 hmr base C:\dsh + C:\dsh\dw-plugin 的 root 列表无需单列）。

行进中注意：本插件的数据目录是 `C:\dsh\data-mailhub`（旧 `C:\dsh\data-mail163` 的草稿/询价文件没有自动搬迁；需要时人工处理）。