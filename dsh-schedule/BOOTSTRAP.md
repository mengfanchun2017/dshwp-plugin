# dsh-schedule · 安装、验证与排错

> 本文回答**怎么做**。日常用法看 [README.md](README.md)，为什么这么设计看 [ADR.md](ADR.md)。当前验证基线：**0.2.3 / 2026-12-24 / DSH 0.3.0-rc.5 / desktop**。

| 文档 | 回答什么 | 什么时候看 |
|---|---|---|
| [README.md](README.md) | 怎么用、界面与行为约定 | 使用前 |
| BOOTSTRAP.md（本文件） | 安装、更新通道、验证命令、排错 | 换机器、升级、出问题时 |
| [ADR.md](ADR.md) | 关键决策、代价、被否决的方案 | 改代码前 |

## 0. 先看更新通道

| 改了什么 | 怎么生效 | 用户要做什么 |
|---|---|---|
| `lib/client.js`（浏览器半） | `client-hmr` 每 500ms 轮询 → 页面重执行 bundle | 存盘即可；没有注册新依赖时无需重启 |
| `lib/index.js`（宿主半） | `dsh-hmr` 的 `root` watcher → 模块热替换 | 已配 `hmr.root` 后存盘即可 |
| `cordis.patch.yml` 的 `config:` | 精确路径 watchConfig → recompose 该行 | 存盘即可 |
| `package.json` 的 `exports` / `main` / `dsh.*` / `version` / 首次新增 bundle | profile reconcile | **完全退出 DSH 再打开**一次 |
| `hmr.base` / `hmr.root` 本身 | 启动期配置（HMR apply 时建 watcher） | **完全退出 DSH 再打开**一次 |

本次把旧 `dsh-schedulesend` 从 profile 移除后，用 `install.ps1 -Only dsh-schedule` 把 `dsh-schedule` 以 `link:` 加进 profile 依赖与 bundles；同时把 desktop profile 的 `hmr` 行从 `dw-plugin/dsh-schedulesend` 改成 `dw-plugin/dsh-schedule`。**本次实测新插件即时出现在 live Client Slot 树里并处于 active**（`conversation.input.right` 的 `dsh-schedule-toolbar`、`conversation.composer.dock` 的 `dsh-schedule-dock`），旧插件两个条目已消失；宿主也在新默认目录 `C:\dsh\data-schedule` 自动建目录。`hmr.root` 是启动期配置，**为让以后改宿主半源码也能热重载，建议找机会完全退出 DSH 一次再打开**（关窗口只是缩到托盘，不是退出）。

## 1. 安装与文件

仓库：`C:\dsh\dw-plugin`（扁平布局）。本插件目录 `C:\dsh\dw-plugin\dsh-schedule`。

```powershell
& "C:\dsh\dw-plugin\install.ps1" -Only dsh-schedule
```

它读取仓库根 `list.json` 的条目，然后执行 `dsh plugin --profile desktop add link:C:\dsh\dw-plugin\dsh-schedule`。**不要**用 `dsh plugin add` 手敲 npm 包名，也不要用 `plugin_manager install_bundle` 绕过本仓库清单。

标准文件：

| 文件 | 作用 |
|---|---|
| `package.json` | 包名 `dsh-schedule`；`dsh.bundle.patch`；`dsh.client` 与 `exports` 的 `./client`、`./locale/*.json`、`./icon` |
| `cordis.patch.yml` | 插入宿主行 `id: dsh-schedule` / `name: dsh-schedule` |
| `lib/index.js` | 宿主：持久队列、定时器、HTTP 接口，到点走 `sessionController.prompt` |
| `lib/client.js` | 浏览器：注册两个插槽、选中状态、提交拦截、轮询摘要 |
| `locale/zh.json` / `locale/en.json` | 插件管理页显示名 `Mschedule` 与描述 |
| `icon.svg` | 自绘时钟+纸飞机图标（64×64，原创） |
| `README.md` / `BOOTSTRAP.md` / `ADR.md` | 怎么用 / 怎么做 / 为什么 |
| `test/host-smoke.mjs` / `test/client-smoke.mjs` / `test/quick-smoke.mjs` | 随包烟测（19 条，零第三方依赖） |

**显示名与包名不同**：界面显示 `Mschedule`，目录/包/清单 name 都是 `dsh-schedule`。删除时三处一起删（插件目录、list.json 条目、profile 的 hmr root 那一行）。

## 2. 配置

可在 desktop profile 的 `dsh-schedule` 行加：

```yaml
    - id: dsh-schedule
      name: dsh-schedule
      config:
        dataDir: 'D:/schedule-data'
```

`dataDir` 不填默认 `C:\dsh\data-schedule`（由 `lib/index.js` 所在目录向上三级推导，再拼 `data-schedule`）。相对路径按宿主进程 cwd 解析，建议写绝对路径。目录首次使用自动创建，`queue.json` 是单文件、原子写（临时文件+rename）。

## 3. 验证

### 3.1 烟测

用 DSH 自带 Node：

```powershell
$node = "$env:USERPROFILE\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
& $node --test "C:\dsh\dw-plugin\dsh-schedule\test\host-smoke.mjs" "C:\dsh\dw-plugin\dsh-schedule\test\client-smoke.mjs" "C:\dsh\dw-plugin\dsh-schedule\test\quick-smoke.mjs"
```

期望 **19 tests / 19 pass / 0 fail**（0.2.3 实测：Node v24.22.3；host 8 + client 8 + quick 3）。其中 0.2.1 新增的 `quick-smoke.mjs` 3 条覆盖：四个快捷项字面（含英文；严格等于标签、不含「测试」）；固定时刻按本地日历日计算、12:01/18:01 已过则 NaN（按钮禁用，不顺延到明天）；字典键集一致且每个快捷键在源码中各出现一次（zh/en 各一）。
- host 8：默认目录在仓库外、输入校验、创建后 800ms 前未调用 prompt、到点只发一次原文、重启后补发、取消/重复取消、瞬时失败同 requestId 重试、永久失败保留可取消、路由方法/来源/Content-Type/参数错误、apply 注册与清理；
- client 8：模块加载与字典键集一致、两个插槽注册、已选中提交不调用原 submit、成功才清草稿并自动关闭、失败保留草稿和选中、**过期选择本地拦截并保留草稿**、附件/引用/引号/命令拦截、取消与刷新、派发期间追加文本保留、dispose 恢复原 submit。

0.2.3 另做了 **隔离 DSH Web + Playwright（Edge headless）** 的真实浏览器验证（临时 DSH_HOME、临时 `dataDir`，不碰真实队列）：正常 `10 分钟后` 发送成功、草稿清空、面板取消后队列为 0；选 `1 分钟后` 等过期，工具栏自动变「时间已过」，点发送不再发 POST，自动打开面板并显示红字「时间已过，请重新选择。」，草稿保留、队列为 0。

0.1.0 时另有 **React 19 + JSDOM** 的 DOM 交互烟测（3 条）用临时目录中的依赖跑通，不随包发布、不加进插件 `node_modules`（HMR root 内不能有点目录/node_modules），验证了面板打开、快捷选中、启用摘要、已排期摘要、多条列表、逐条取消、Esc 关闭、自定义过去时间报错、未来时间替换、× 关闭后摘要消失。0.2.0 的改动（更名 + 工具栏排期态）用同一路径补了一条 DOM 检查，覆盖「已定时 · 时间」「N 条已定时」「N 条未发送」三种工具栏状态。

### 3.2 运行时（不用重启即可看 live 注册）

通过 `cordis_inspect` 查询：
- Client `Slots.listSubTree(root: "conversation.input.right")` → occupants 包含 `dsh-schedule-toolbar`（order 6，active）；
- Client `Slots.listSubTree(root: "conversation.composer.dock")` → occupants 包含 `dsh-schedule-dock`（order 5，active）；
- Host `Config.listConfigs(name: "dsh-schedule")` → 出现条目 `include:dsh-schedule`（无 Config schema，状态 `absent` 正常；只要条目在就说明宿主模块活了）。

本次实测：
```
conversation.input.right occupants:
  dsh-connect-workbuddy-composer-credits (order 4)
  dsh-schedule-toolbar               (order 6)
conversation.composer.dock occupants:
  activity (0), usage (1), dsh-schedule-dock (5), workbuddy stats (10), cli-live (11)
```

### 3.2.1 桌面窗口实测（2026-12-24）

本轮 Cua 获得了授权，在真实 Electron 窗口里从零做过一遍：
1. 新建一个空白会话，底部 hero 工具行实际出现时钟图标 + 中性「定时」（位于模型选择器左侧，不挤占输入区）。
2. 实际鼠标点击打开面板（0.2.0 实测）：能看到「定时发送」标题、说明、当时的 `1/5/30 分钟后`、日期时间输入（本机时区 Asia/Shanghai）、“启用定时”；点击 `1 分钟后` 后变为「今天 09:06」品牌色药丸 + ×。0.2.1 已把快捷项改为 `1 分钟后` / `10 分钟后` / `今天 12:01` / `今天 18:01`；0.2.2 按用户澄清去掉 1 分钟项的「（测试用）」说明，标签严格为 `1 分钟后`。逻辑由 `test/quick-smoke.mjs` 覆盖（未重新做真机截图）。
3. 在输入框键入 `定时发送自测：只回复「收到」`，工具栏仍显示已选时间；点发送后，草稿清空、定时开关关闭，**对话里没有立即出现消息**。
4. 到 **09:06:00** 消息才作为普通用户消息出现，标题自动成为「定时发送自测回复收到」，助手回复「收到」；随后 `C:\dsh\data-schedule\queue.json` 的 `jobs` 为空。
5. 测试发现的 UI 空档：空白会话 hero 不渲染 dock，发送排期后没有摘要行；因此 0.2.0 增加了工具栏排期态（已定时/多条/未发送），并补了 DOM 检查。该补充是在这次实测后通过 HMR 装入的，没有再次占用用户已切换的会话做窗口点验。

这轮同时确认旧插件的真实交付：昨天设置的 18:01 任务按点送达；本次 08:57 的“测试 把这个功能升级……”消息也是旧插件排期后按点送入会话触发迁移。

### 3.3 手工端到端（可重复做）

1. 在一个空白或**已有会话**（不要把测试排到正在跑的长任务里；空白 hero 只有工具栏排期态，没有 dock 摘要）输入一条短文本，例如 `定时自测：只回复「收到」`。
2. 点「定时」→「1 分钟后」→ 工具栏变时间药丸、下方出现状态行。
3. 点发送。立刻确认：草稿清空、文件出现/已有一条 `pending`、对话里**没有**这条消息、模型没有回复、工具栏回到中性「定时」、下方显示排期摘要。
4. 在输入框再打一句普通文字并立即发送（或等待）。在到点前，测试消息不应出现；到点后它作为普通用户消息出现，模型回复。
5. 查看 `C:\dsh\data-schedule\queue.json`：到点已送达后 `jobs` 中该条消失；取消、重启补发可用烟测覆盖，也可重复上面步骤后点排期摘要旁的 ×、等 2 秒确认消息永远不出现。

接口（同源页面 cookie 认证，普通命令行 curl 会 401）：
- `GET /api/dsh-schedule/status?sessionId=<id>` → `{ok, now, jobs:[{id,sessionId,text,dueAt,dueAtIso,createdAt,status,attempts,lastError?,nextAttemptAt?}]}`
- `POST /api/dsh-schedule/create` body `{sessionId,text,dueAt(ISO),timeZone?}` → `{ok, job}`
- `POST /api/dsh-schedule/cancel` body `{id,sessionId}` → `{ok, removed}`，不存在 404，跨会话 403

全部路由拒绝 `Sec-Fetch-Site: cross-site`、跨源 `Origin`、非 `application/json` 写请求；返回 `Cache-Control: no-store`。

## 4. 排错

| 现象 | 先查什么 | 处理 |
|---|---|---|
| 输入框没有「定时」 | live Slots 里有没有 `dsh-schedule-toolbar`；`package.json` 是否导出 `./client`；`dsh.client.inject` 是否含 conversation 并已在 profile bundles | 首次装 bundle 完全退出再开；看模块是否加载（字典/样式由 apply 注册） |
| 有按钮但报「定时服务暂不可用」/接口 404 | Host `Config.listConfigs(name:"dsh-schedule")` 是否有条目；profile 是否包含包且 link 目录可读（`node_modules\dsh-schedule`） | 说明宿主半未加载，重装/完全退出再开；浏览器半独立热加载时可能短暂先于宿主半就绪 |
| 点发送仍立即发送了 | 控件是否显示已选中时间药丸；`lib/client.js` 是否 `inject` 了 `conversation`；是否被另一个运行时实例 tar 推送覆盖 | 重新看 live slots；看控制台是否 slot entry crashed；用客户端烟测回归 `shell.submit` 包装 |
| 选了时间、输入久了后点发送像没反应 | 工具栏时间药丸是否已变「时间已过」；是否仍在新建会话首屏（hero 不渲染 dock，0.2.2 及以前错误看不到） | 升到 0.2.3+：到点自动标「时间已过」，点发送会打开面板并红字提示，草稿保留，重选未来时间即可；客户端改动走 HMR，无需重启 |
| 报「只支持普通文本」 | 草稿是否有附件、引用/引文胶囊、以 `/` 开头 | 移除附件/引用、改成普通文本，或点 × 关闭定时后原生发送 |
| 到达时间后消息没出现 | 宿主当时是否在运行；`queue.json` 里条目状态；是否 `failed` 及 `lastError`；是否到点后还没超过 2s 摘要刷新 | 宿主重启会补发；失败条目可移除后重排；`session/not-found` 表示目标会话已不存在，不能补发 |
| 服务一直转/失败 | `queue.json` 是否被手工改坏；`dataDir` 是否可写 | 坏 JSON 会被移到 `queue.json.corrupt-<ts>` 并空队列启动，日志有 `[dsh-schedule]` error；修目录权限 |
| 普通 `curl` 401 | 正常：默认需要同源 Peer cookie | 用页面实际操作或保留认证的调试入口，不要为调试关闭 auth |
| 升级 DSH 后排期功能失效 | 见 ADR 的「内部依赖 Shell.submit」；看当前 DSH `InputHub`/`SessionInputShell` 是否还暴露 `conversation.input.shell(id)` 和可写 `submit` | 跑烟测；按新版 API 修 `patchSession` 或迁移到正式扩展点 |

日志前缀：`[dsh-schedule]`。队列失败/保存失败只写宿主 logger（或 stderr），不弹原生对话框。

## 5. 卸载与数据

```powershell
# 1) 确认没有待发消息（打开面板逐条取消）或先备份 queue.json
# 2) 从 profile 移除包（按现有 install 脚本生态执行）
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop remove dsh-schedule
# 3) 同步删仓库根 list.json 条目、README 目录行、desktop profile 的 hmr root 行
# 4) 数据目录 C:\dsh\data-schedule 按需保留/手动备份后删除
```

卸载不会自动删除 `C:\dsh\data-schedule`；里面可能还有没能投递的历史任务内容，删前备份。
