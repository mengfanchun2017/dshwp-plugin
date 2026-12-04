## 2026-11-25 归档：session-8f9b0b80-a48e-4115-9547-f56ff9b06358

- 工作区：dw-plugin
- 模型：deepseek-account/deepseek-flash

# 会话归档：B 机插件安装方式与 BOOTSTRAP 文档更新

## 结论与决策

1. **可以用 Git 地址安装**，不必先手动 clone 到固定路径。`dsh-plugin-manager` 的 `parseInstallSpec`（asar 内 `dsh-plugin-manager/lib/types/install-spec.js`）已实际验证可解析以下三种写法，均归为 `kind: 'git'`、host `github.com`：
   - `github:owner/repo#path:/<subdir>`
   - `.../dshplug#path:<subdir>`
   - `https://github.com/.../<repo>.git#path:<subdir>`
2. **两个插件同属一个 monorepo**：`C:\dsh\dw-plugin`，仓库 `dshplug`，分支 `master`，远端 `https://github.com/mengfanchun2017/dshplug.git`（公开仓库）。因是 monorepo，安装必须带 `#path:`。
3. **可直接粘贴的两个地址**（来自各自 BOOTSTRAP.md）：
   - gitok：`github:mengfanchun2017/dshplug#path:/dsh-gitok`
   - synchub：`https://github.com/mengfanchun2017/dshplug#path:dsh-synchub`
4. **安装命令形式**：`dsh plugin --profile desktop add '<地址>'`。前置条件：DSH 桌面版需先启动过一次、然后**完全退出**（`--profile web` 无此限制）。
5. **顺序问题（重要）**：用户原计划"先在 B 机装 gitok + synchub，再跑 `sync-plugins.ps1`"，与手册不符。`两机同步-操作手册.md` §4 Q2 明确 **gitok 在最后，不是最前**；以手册 7 步顺序为准。
6. **两条安装路线可共存**：GUI 路线 A 与 CLI 路线 B 均可，最后一次安装生效（`dsh-gitok/BOOTSTRAP.md` §1.3）。
7. **已知能力边界**：`dsh-synchub` 无法同步插件清单——`lib/index.js` 的 `surfaceEnabled()` 硬编码拒绝 `tier === 'danger'`。

## B 机权威顺序（手册 7 步）
1. 安装 DSH → 2. clone 两个仓库到 `C:\dsh\dw-plugin`、`C:\dsh\dw-base` → 3. 登录 GitHub → 4. 跑 `sync-plugins.ps1` → 5. 配 synchub → 6. 登录 gitok → 7. 重启。

注：`dw-base`（`dshwp-base`）为**私有仓库**，需认证；`dshplug` 公开。

`sync-plugins.ps1` 行为：还原 `inside\profile-manifest.json` → 用 `link:` 依赖执行 `pnpm install`，安装前校验 link 目标，并追加 `pnpm-workspace.yaml`。

## 待办
- [ ] **更新两个 BOOTSTRAP.md**（用户 2026-11-25 新需求）：在 `dsh-gitok/BOOTSTRAP.md`、`dsh-synchub/BOOTSTRAP.md` 中写入
  - 两插件的关系说明；
  - 如何把地址复制给 DSH 安装（含上述两个完整地址与 `dsh plugin ... add` 命令）；
  - 使该页可被搜索到、用户照 GitHub 上的 bootstrap 页即可装完；
  - 明确的"完成判据/勾选清单"，让用户知道工作已完成。
  - 状态：已提出，随后两次"继续"；**未见完成确认**。
- [ ] 清理仓库中残留的探针文件（仍未跟踪）：`_probe-anon1.txt`、`_probe-anon2.txt`、`_probe-empty.gitconfig`、`_probe-gitspec.txt`、`_probe-installspec.js`、`_probe-pm.txt`、`_probe-spec-test.txt`、`_probe-pnpm-git.log`、目录 `_probe-gitinstall\`（含 `.pnpm-store`）。

## 涉及文件路径
- `C:\dsh\dw-plugin\dsh-gitok\BOOTSTRAP.md`（§1.1 路线 A GUI / 路线 B CLI，§1.2 install.ps1，§1.3 两路线共存）
- `C:\dsh\dw-plugin\dsh-synchub\BOOTSTRAP.md`（§6.1 地址，§0.4 A/B 对比表，§0.5 家用机从零安装）
- `C:\dsh\dw-base\inside\两机同步-操作手册.md`（§2 脚本，§4 Q2 顺序）
- `C:\dsh\dw-base\inside\tools\sync-plugins.ps1`（参数 `-Export`、`-Check`、`-RepoRoot`、`-ManifestRel`）
- `C:\dsh\dw-base\inside\tools\安装命令.txt`（路线 B clone + pnpm-workspace.yaml + 14 插件 `dsh plugin add` 清单）
- `C:\dsh\dw-base\inside\profile-manifest.json`（14 deps / 15 bundles，2026-11-22；4 个 `link:` 指向 `C:/dsh/dw-plugin/dsh-*` 与 `C:/dsh/dw-base/demo-rag/dsh-rag`）
- `C:\dsh\dw-plugin\list.json`、`C:\dsh\dw-plugin\install.ps1`
- `~\.dsh\profiles\desktop\package.json`（A 机实际 profile，清单来源）

## 环境
DSH `0.2.2-rc.5`（ProductVersion 0.2.2.0），profile `desktop`，Windows。
## 2026-11-25 归档：session-5d7f6acf-4443-4428-b7dc-346d1c5654dd

- 工作区：dw-plugin
- 模型：deepseek-account/deepseek-flash

# synchub 整合归档

## 结论与决策
- 同步仓库不再保留“配置 / session”双仓库和开关，强制合并为**单一仓库**。
- 唯一同步仓库定为 **`dsh-msynchub`**（由原 `dsh-session` 改名）。
- GitHub 上的 **`dsh-config` 仓库删除**，并重新整理仓库结构。
- `dsh-msynchub` 作为 dsh 同步的唯一仓库；其他 session / 插件的同步也统一使用它。
- 仓库结构需专业设计，便于直接查看、理解备份内容。
- `dshplug` 已在 GitHub 改名为 **`dswp-plugin`**，相关配置与引用需整体更新。
- 用户后续更正：`dshwp-config` **不是**合并目标；相关仓库命名需与 synchub 配置对齐，属于检查更新，不是这些仓库本身有问题。
- 用户确认执行清理。

## 待办
- [ ] 将配置与 session 同步整合进 `dsh-msynchub`，设计清晰目录结构。
- [ ] 删除 GitHub 上的 `dsh-config` 仓库。
- [ ] 更新 `dswp-plugin`（原 `dshplug`）相关配置、引用和命名。
- [ ] 对齐 `dshwp-config` 与 `dswp-plugin` 在 synchub 中的设置位置，避免弄错。
- [ ] 按用户确认执行清理（旧仓库 / 旧配置）。
- [ ] 先查看 `session-85cb7c21-57a0-4ff5-8757-c1b61e8595ef` 对 synchub 的修改，再继续本 session 工作。
- [ ] 其他 session 也在加功能，改动前先列清正在做的内容，避免轻易修改文件。

## 待确认
- 各工作区的 `agent.md` 及其他记忆文件是否需要纳入 `dsh-msynchub` 同步。
- 若已开启其他 GitHub 同步，相关文件是否会在别处同步、从而不在 synchub 中重复处理。
- “清理”的具体范围（旧仓库、旧配置、旧引用）。

## 涉及对象
- 仓库：`dsh-msynchub`、`dsh-config`（待删除）、`dswp-plugin`（原 `dshplug`）、`dshwp-config`
- Session：`session-85cb7c21-57a0-4ff5-8757-c1b61e8595ef`
## 2026-11-25 归档：session-747966af-f5dd-467b-aaa3-a7712644b09e

- 工作区：dw-plugin
- 模型：deepseek-account/deepseek-flash

# 会话归档：dsh-synchub（Msynchub）

## 项目与边界

- 目标：`dsh-synchub`（显示名 `Msynchub`）功能完善 + 可开源发布；同时让 `dshwp-plugin`、`dw-base` 两个代码仓库纳入同步。
- 目录迁移：`C:\dsh\dshplug\dsh-synchub` → `C:\dsh\dw-plugin\dsh-synchub`；`C:\dsh\base` → `C:\dsh\dw-base`；仓库改名 `dshwp-base` / `dshwp-plugin`。
- **硬边界**：不由助手执行 `plugpush.ps1` / `install.ps1` / `git push` / `npm publish`。
- **生效方式**：改 `lib/index.js` 需完整重启 DSH；改 `lib/client.js` 只需页面刷新（Ctrl+R）。
- **禁止触碰** `dsh-getbrain`：不加 `.tmp-*` 的 gitignore 规则、不删其 `.tmp-*` 文件，`gn.py` 保持未提交状态（用户在另一个 session 处理中）。

## 已完成

1. **设置页空白** — 根因是 `lib/client.js`（约 967 行）缺一个逗号；已修复，并新增 `test/render-smoke.cjs` 作为回归防护。
2. **侧边栏重做为仪表盘** — 替代原来"还缺两个仓库地址"式教程文案；改为展示待同步/落后/待推送数量、自动同步状态与下次时间、手动操作按钮（立即同步 / 提交并推送 / 拉取并应用 / 重新检查）。用户确认"已经好了看着不错"。
3. **性能修复** — 旧 `/status` 10.5–15.5 s、`/preflight` 37.6 s、`/self-check` 42.7 s，前端 `getJSON` 30 s 超时导致请求被中断。引入 `fast` 路径与 `FETCH_TTL_MS = 8000` + `FETCH_CACHE`（缓存 Promise，并发请求共用一次网络往返）后，`/status?fast=1` 实测 **723 ms**。
4. **通道仓库整理** — 删除 `dsh-config` 里 2026-11-12 的旧 `snapshots/`（29 个文件，非本插件写入）；两个通道仓库分支统一到 `main`（原 config 为 `master`）。
5. **代码仓库同步能力** — 设置中可配置额外的代码仓库，侧边栏显示其状态并可手动同步；`dshwp-plugin`、`dw-base` 已接入。
6. **`dw-base` "无处提交（git 没有）"** — 已修复；用户确认"同步功能正常了"。
7. **侧边栏初次进入误报"未配置"** — 已修复，不再显示误导性的"刷新中/未配置"文案。
8. **Session 修复能力** — 依据 `session-7e2afa3c-...` 的故障过程，收敛为单一能力（见下决策）。
9. 相关改动已提交并推送（用户下达"提交"）。

## 关键结论与决策

- **session doctor 只做一件事**：报错时把 session 修到"可用"，其余（重复引用、空目录、归档等）交给专业 session 管理插件，不作为 synchub 的职责范围。
- **不重建** `default-workspace` 的 44 个 session 注册（用户明确"不用重建了，现在已经恢复了所需内容"）。
- **分支自适应**：`DEFAULT_BRANCH = 'main'` 仅作兜底；实际分支由 `branchOf()` 读 `.git/HEAD`（正则 `/^ref:\s+refs\/heads\/(\S+)$/`），远端用 `probeBranch()` 走 `git ls-remote --symref origin HEAD`。
- **未同步口径统一**：`unsynced = 仓库未提交 + 本机未暂存`。旧版用 `git status --porcelain -uno` 在两个空仓库上恒为 0，导致面板误显示"已对齐"（用户实际在 GitHub 看到空仓库），因此新增 `payloadMissing`（`!existsSync(payloadDir)`）来区分"零提交/从未暂存"。
- **`pending` 不在轮询里算**：扫全量文件 + 算指纹（sessions 可达 80 MB+）太贵，只在显式 `opts.scan` 时计算，否则置 `null`（表示"没查"，不假装 0）。
- **能省的是进程数，不是字节数**：Windows 上每次 git 调用固定 80–120 ms，与仓库大小无关；`codeRepoState` 控制在 2 次（最多 3 次）git 调用。

## 技术事实（已实测确认）

- `$DSH_HOME` = `C:\Users\franc\.dsh`，是 DSH 的家目录，**不是**插件工作目录；插件状态目录是 `C:\Users\franc\.dsh\dsh-synchub`，其下 `repos\{config,sessions}` 与 `payload/`。
- 同步模型：`$DSH_HOME` →（暂存）→ `payload/` →（commit/push）→ `origin`。
- 网络 git 开销：`ls-remote --symref` 3947 ms、`fetch origin --prune` 2766 ms；本地 `rev-parse` 130 ms、`status --porcelain -uno` 47 ms、`ls-tree -r` 45 ms、`log -1` 44 ms。
- 认证：MinGit 2.56.0.windows.4 + `wincred`；PAT 存于 Windows 凭据管理器 `LegacyGeneric:target=git:https://github.com`，`username=mengfanchun2017`，密码长度 40（经典 `ghp_`，非 GCM OAuth）。这正是家里新机器缺的那一环。
- `gitok` v0.3.11 提供 `gitok_bootstrap`（新机器一键修认证），另有 `doctor/list/verify/login/revoke/adopt/rotate/monitor`。
- Session 存储：`sessions\<munged-workspace-path>\<session-id>\session.v4.jsonl.zstd`；`.zstd` 是**多帧**（`session-7e2afa3c` 为 933 帧，1,738,834 B → 5,842,989 B / 1707 行）；`zlib.zstdDecompressSync` 只解第一帧，而第一帧恰是 `{"type":"session",...}` 头 —— 正好够做 header-only 读取。DSH 内置 Node 为 **v24.21.0**。
- 路径 munging：`--` + 盘符 + `-` 分隔 + `--`，例 `C:\dsh\dw-base` → `--C-dsh-dw-base--`。**反向解码不可靠**（`-` 与路径分隔符歧义），一律正向编码候选路径后比对。
- `workspace.json` 结构：`{unit, global:{initialized, defaultWorkspaceId, workspaceIds[], archivedSessionIds[], pinnedSessionIds[]}, tables:{workspaces:{<wsId>:{path, title, sessionIds[], createdAt, updatedAt}}}}`。
- 插件通过 `link:` 依赖挂载于 `C:\Users\franc\.dsh\profiles\desktop\package.json`。
- 校验用 bundled node：`C:\Users\franc\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`，须裸跑（不要接管道），否则沙箱报 `\\.\pipe\LOCAL\...` EPERM。
- `.NET` 的 `[IO.File]::ReadAllText("相对路径")` 按进程 cwd 解析，不认 `Set-Location`，必须用绝对路径。
- `gh` CLI 未安装；GitHub API 走 REST `Invoke-WebRequest`，token 由 `git credential fill` 取，不打印。

## 待办

- `sessiondoctor-smoke.cjs` 测试（用户所说"任务7待处理"）。
- 侧边栏刷新节流：未到刷新时间就复用上次结果，并显示"上次检查时间"，与 20 分钟空闲策略合并简化。
- 设置中支持添加任意路径的代码仓库（非 `C:\dsh` 下），并在侧边栏显示与触发同步。
- 解释项（已答但可沉淀进 README/Bootstrap）：`C:\Users\franc\.dsh` 是什么；`dw-base` 曾误报"同步成功"的原因。
- 新机器 Bootstrap 文档（家用机安装 synchub + gitok + 拉取 `dshwp-plugin`/`dw-base`）。

## 涉及文件路径

- `C:\dsh\dw-plugin\dsh-synchub\lib\index.js`（`VERSION = '0.5.9'`，`inject = ['webServer']`，18 条路由）
- `C:\dsh\dw-plugin\dsh-synchub\lib\client.js`
- `C:\dsh\dw-plugin\dsh-synchub\test\render-smoke.cjs`（另有多份 smoke 脚本）
- `C:\Users\franc\.dsh\profiles\desktop\package.json`
- `C:\Users\franc\.dsh\workspace.json`
- `C:\Users\franc\.dsh\dsh-synchub\repos\{config,sessions}`
- `C:\Users\franc\.dsh\sessions\<munged>\<session-id>\session.v4.jsonl.zstd`
- `C:\dsh\dw-base`、`C:\dsh\dw-plugin`
## 2026-11-27 归档：session-4337429b-e34b-48f4-abde-d4993aa1b1e0

- 工作区：dw-plugin
- 模型：deepseek-account/deepseek-flash

# 会话归档：Mgetbrain / dsh-getbrain 知识管理界面开发

## 1. 用户原始诉求（逐字保留关键句）

- 「界面的样式再方便一些…可以拖动么？可以回退么？相当于一个给getbrain设计的知识管理界面…也可以用他发芽，审问这些能力」
- 「你深度调研下知识管理的理论，这些都沉淀在文档中，后续进行持续开发，并且技能架构要能够支持上面的要求。持续做我下班了明天看结果。」
- 后续报障：「每个下面都有 非书本单篇 是默认的么？」「现在选择不能选择父层级」「运行失败了，检查后继续完成工作」
- 三轮界面缺陷：①「侧边栏很多都是白色底色按钮 看不见上面的字」②「移动的位置，让填知识库还是什么的id，根本做不到，能否选择」③「删除功能还是要（可以加提醒）」
- 最新：「侧边栏点击进去没有反应」→ 重启后仍「侧边栏 Mgetbrain这个点了是空白的」

## 2. /goal 内容

- Goal id `goal-748b17f1-f068-4611-8db4-5a5ddad8cf27`，revision 3，phase `complete`，maxGoalRounds 40，activation `disarmed`。`resume` 被拒：`cannot resume goal ... from phase "complete"`。
- Objective（逐字）：「把 Mgetbrain 做成真正的个人知识管理系统：①补齐 Get笔记 的分类与知识管理短板（可拖拽、可回退、目标可选不必填 id、可删除且带提醒）；②支持笔记的拉取/更新/调整/合并全生命周期；③让 AI Agent 能读取并据此创新、理解用户主要工作内容；④沉淀为可多人使用、可按知识库方式发布与便捷检索的知识管理基础设施。交付须为代码实现 + 文档 + 可复现验证，不靠猜。」
- 交付现状：①②③ 已实现；④ 在用户选定范围「本地全文检索 + 导出静态站点」下完成（v2.9.0，已验证）。**但曾把未完成的 ④ 误标 complete，用户从状态里发现「还有一个任务」，已当面纠正——此为该会话的可信度污点，后续结论须以复核为准。**

## 3. 用户三处关键修正（改变架构，必须遵守）

1. **「多人」= 一个账号三个人，不是多租户**（逐字）：「我是说我这个get笔记是多人用一个账户…有学习的（孩子）也有工作和AI思考的（我的）还有部门会议的（老婆的）…维护（做分类）主要还是我一个，不是这个插件要多人使用做处理。」
   → 架构改为 **persona/owner 归属轴**（我 / 孩子 / 老婆 / 共用 / 未知），否决账号体系、权限、冲突合并、审批流。
2. **平台 = Windows DSH App**（逐字）：「我是在win dsh app 不是cli网页版本，首先满足win的应用版本，如果可以兼容则兼容网页。」→ 根因：`dsh-harness-dev-context` 只注入 checkout 路径与 Web GUI URL，**不含 App 版本/发行形态/平台**。已把环境事实表写入 `~/.dsh/AGENTS.md`。
3. AGENTS.md 机制需官方解释（已写入文档并口头答复）。

## 4. 已确认的技术结论（有实测支撑）

- 三件套热更新语义：`index.js` 新增路由须重启 App 或 `plugin_manager set_plugin enabled:false→true`；`client.js` 刷页即可；`gn.py` 每次请求重拉，改完即生效。
- 路由判据：已注册的 POST-only 路由对 GET 返回 **405**，缺失路由返回 **404**。
- 颜色 token：只有 `--dsw-alias-*` 是语义色；asar 内引用 155 个但**实际只定义 138 个**，17 个 used-but-undefined。`var(--x)` 无定义 = 空 → 透明底 + 硬编码 `#fff` = 白底白字。安全前景色 `--dsw-alias-label-primary-foreground`（亮 #fff / 暗 #0f1115，随主题翻转）；填充 `--dsw-alias-state-business-primary`。
- Get笔记 OpenAPI `https://openapi.biji.com`，前缀 `/open/api/v1`，约 2 QPS，`minInterval 0.55`。
- 发芽端点为官方只读：`GET /resource/note/sprout?id=` → 200；`POST` → 404；另 13 个 AI 候选端点全 404。
- 撤销按**状态收敛**实现，不做逆操作（`kb_batch_add` 只加不移，天真 `kb_remove` 会踢掉原有归属）。
- `runGn` 返回 `code` 是**字符串**（`'OK'/'EXIT_N'/'TIMEOUT'`），只能判 `out.ok`。
- `detail` 真实结构是 `{"note": {...}}`；`gn.py detail` 取**位置参数** note_id。
- `inventory` 树只有知识库层带 `id`，`courses/books/lectures` 只有 name/count。
- 笔记类型实测分布（4321 篇）：ref 3975、audio 66、plain_text 63、meeting 59、link 39、class_audio 37、internal_record 33、img_text 21、recorder_audio 16、local_audio 10、book 1、recorder_flash_audio 1。
- 中文检索：SQLite FTS5 可用；`unicode61` 把整段 CJK 当一个 token（「高考」0 命中），`trigram` 要求 ≥3 字（两字词失败）→ 方案为**自算相邻 bigram** 入 FTS5，`snippet()` 不可用，另存 `meta.body` 自截片段。无 jieba/thulac/pkuseg。
- 工作区已改名 `C:\dsh\dshplug` → **`C:\dsh\dw-plugin`**；GUI 端口 49791 → **59439**（每次从 runtime context 读，勿硬编码）。

## 5. 已修缺陷（含理由）

- `renderUndo` 读 `undo.data.list`（实为 `{phase,list}`）→ 恒显「没有可撤销」；改为 `undo.list`。
- `renderApply` 无计划时 `return section` → 撤销区永不渲染；改返回含 `renderUndo` 的 div。
- `setUndos` 声明在 `runApply` 之后 → TDZ，真写即崩；前移。
- 真写成功后不刷新撤销列表 → 加 `setUndos({phase:'idle',list:[]})`。
- 颜色替换遗留 10 处 `var(--dsw-alias-x))` 多括号 → 清零；改后 **0 处硬编码 #fff/#000**。
- 关键词抽取三代失败（抽到「整体来讲/的东西/这一块」）→ v3 加标点切句、禁虚词/数词开头、df>15% 剔泛词。
- `_book_of` 无书名返回 `None`；`cmd_resolve` 用 `[course] + ([book] if book) + [title]` 保证与树逐段对应。

## 6. 涉及文件

- `C:\dsh\dw-plugin\dsh-getbrain\gn.py`（约 3775 行，py_compile 0）：`cmd_undo_snapshot/_infer_delta/cmd_undo`、`cmd_sprout`、`_keywords_of`、`cmd_context_pack`、`DEFAULT_PROMPTS/ACTIONS`、`TRASH` 与 `_save_to_trash`、`cmd_note_delete` 门禁、persona 判定（`PERSONA_MIN_SCORE = 5`）、FTS5 索引与 `find --owner`、`agent-brief`。
- `...\client.js`（约 2639 行，node --check 0）：`renderUndo`/`renderAI`/`renderApply`、拖拽 drop target、`T(k,fb)` 兜底（230 处调用，0 缺兜底）。
- `...\index.js` 13 条路由（status/summary/inventory/report/plan/auto-plan/apply/undo/undos/ai/context-pack/sprout/log）。
- 文档：`docs/PKM-THEORY.md`、`docs/UNDO-DESIGN.md`、`docs/AI-ACTIONS.md`、`docs/PKM-ROADMAP.md`、`docs/HANDOFF-2026-11-18.md`、`README.md`、`SKILL.md`、`package.json`（2.10.0）、`C:\dsh\dw-plugin\list.json`（version 2.10.0）。
- `~/.dsh/AGENTS.md`（新增环境事实表）。

## 7. 待办 / 未闭合

- **当前阻塞：侧边栏 Mgetbrain 点击后空白（重启后依旧）** — 尚未定位。已掌握线索：`sidebar.panellist` 由平台 `sidebar` slot 声明为子槽（`kind:'list', scope:'root'`），`PanelIcon` 经 `renderSlot('sidebar.panellist',{size,active},{only:id})` 渲染；官方注册范式见 `dsh-client-ui-plugin-manager`。仍需查插件侧 panel 注册/id 是否与 `selectPanel` 匹配、渲染是否抛错。
- 文档遗留（子代理自报，未处理）：`list.json` description 仍旧文案；`HANDOFF-2026-11-18.md` 与 `docs/PKM-THEORY.md` 仍写 4053（与 4052 冲突）；阈值降为 5 的单关键词过判风险未入文档；`personas`(368) 与 `agent-brief by_owner`(77) 两口径易误读；`find` 会因 `state\index.db` 被占用报 `database is locked` 未写说明；「111 书架 + 约 1836 未归类」未复核；`共用` 实际自己记的为 0 篇。
- 用户尚未审阅：README §11.14、SKILL.md、PKM-ROADMAP.md 的本轮增补。
## 2026-11-29 归档：session-f8f47699-1a49-4596-bdb3-e51bdb1d559e

- 工作区：dw-plugin
- 模型：deepseek-account/deepseek-flash

# 会话归档：dsh-getbrain（Mgetbrain）插件开发

## 一、结论（已确定的事实）

**本次交付的两份文档**

1. `docs/AGENT-BRIEF-SCHEMA.md`（约 200 行，12 节）— 记录 agent brief 提纯包的全部 **12 个顶层字段**：`ok` / `generated_at` / `scope` / `todos_total` / `todos_by_owner` / `todos` / `work_sources` / `recent_own_records` / `type_counts` / `own_topics` / `by_owner` / `reading_hint`。
   - 另单列「路由信封」（`ok`/`data`/`output`），并注明它**不是**提纯包字段。
   - HTTP 参数默认值：`days` 0、`top` 12（≤50）、`recent` 10（≤50）；路由的 `ok` 是进程退出码，不等于 `brief.ok`。
2. `docs/REDUNDANCY-REPORT.md`（28,362 字节）— 知识库同名标签核查：
   - 重复名 **110** 组；**109 组纯冗余**、**1 组需保留**（「系统思维」）、待人工确认 0。
   - 110 组**全部落在 `BOOKSPACE`（得到电子书书架）**：122 个库中 111 个书架、11 个自建库；11 个自建库无一重复。
   - 109 组两边的 `note_id` 集合完全相等（标签类型均为 `system`）；覆盖 2162 篇，110 组合计 2163 篇（并集 = 求和，无重叠）。
   - 「系统思维」：书架 `0PX8ko40`（1 篇）⊂ 标签 `36129721`（4 篇，`ai` 类型），多出 3 篇来自其它来源 → 两边都要保留。
   - 相邻发现：标签「AI」有两个 ID（`36117013` ai/21 篇、`36111209` manual/5 篇，交集 0）；`id_renamed` 为空。

**已修复/已补充（此前会话记录）**
- `client.js` 补齐 36 个缺失 locale key（zh/en 双份），修复空白面板根因（错位未闭合的 `React.useEffect` 吞掉 17 个 hook）。
- `README.md` 修正 §0 路径（`dshplug`→`dw-plugin`、"3 个 HTTP 路由"→22）、§11.14(l) `persona_mtime`→`persona_sig`，新增 §11.15。

## 二、决策与理由

| 决策 | 理由 |
|---|---|
| 合并 = 读旧正文 → **写一条新笔记**，旧笔记一条不删 | 平台**没有合并接口**；代价是新笔记为全新 ID，指向旧 ID 的引用会断 |
| 110 组重复**不要直接合并** | 平台无合并接口、书架/system 标签很可能不可删、删除不可逆 → 只能「择一保留 + 另一方停用/隐藏」 |
| 合并前置条件 | 先备份；一律按 ID 操作；先验证「不可删」；小批量试点 |
| owner 由**本地计算** | 平台无此字段。枚举 `我/孩子/老婆/共用/未知`；4 级信号：手动钉死 999 > 知识库 +12 > 标题 +5×≤3 > 正文 +1×≤5；阈值 5，且须**严格大于**第二名 |
| 推论：`by_owner` 中的 `共用` 只能来自 personas.json 手动钉死 | `by_owner` 只遍历「自己记的」笔记，摘录的「共用」不进 `by_owner` |
| 重启语义 | `client.js` 改动 → App 窗口 Ctrl+R；`index.js` / `cordis.patch.yml` / 新 HTTP 路由 → **必须重启 App** |
| 数据目录独立 | `C:\dsh\data-getbrain` 与仓库同级、自动创建、**不进 Git** |
| CLI 独立跑写测试必失败（401） | 凭证由宿主注入（`~/.dsh/.credentials.yaml` + env），`gn.py` 本身只读 env/settings/config.local.json |

**已写入文档的诚实边界**：待办只认 `### 待办事项` 小节的列表行；`--days` 会漏掉解析不出创建时间的笔记；`untagged`/`no_content_tag`/`no_kb` 口径不同不可相加；`todos_total` ≠ `todos` 长度属正常；路由不暴露 `--into` / `--top-todos`。

**数据不足（未实测）**：`type_counts` 中 `type` 为 `null` 时的键形态；`cmd_agent_brief()` 镜像目录不存在时 `raise ApiError` 的路由层表现；`why_samples[].why` 类型（据 `'；'.join` 反推为数组）；`--into` 传绝对路径的实际行为；`todos[].type` 缺 `or ""` 兜底是否有意为之；system 标签/书架是否真不可删；标签外部引用；镜像时效（`ids.json` 2026-11-22、`kb_scopes` 2026-11-18）。

## 三、待办

**A. 交互与信息架构（用户明确要求）**
1. **ID 获取**：素材包 / 「查平台发芽」菜单需手填 ID 且用户不知 ID → 笔记页加「点击复制 ID」。
2. **菜单整合**：当前菜单与下方面板重复、点击互相切换 → 统一为一个入口，按场景组织为：归整一批笔记 / 一次归完未归库的 / 执行·回退 / 让 AI 帮我想 / 看库的情况 / 分类调整 / 自动归类 / 确认执行 / AI 动作 / 笔记现状 / 执行日志。
3. **浏览与操作合一**：在树上勾选笔记后**直接**出现合并、删除、预览等操作，取消「选中→再传给合并/删除」的二次传递。
4. **笔记预览**：选中笔记可预览正文（知识库原文已下载到本地镜像）。
5. **知识库结构**：当前「按知识库」分割展示的其实是每条笔记的第一个标签，并非库自身结构 → 先调研能否取到真实知识库结构，再定结合方式。
6. **拖动调整**：目前无拖动排序/移动能力 → 调研可行性。

**B. 功能归并与文案**
7. 分析「自动归类」与「AI 动作」能否合并。
8. 自动归类：精简展示与反馈；重写干跑（dry-run）的引导与说明（当前难理解）；「确认执行」与「自动归类」的关系需讲清（先干跑后确认）。
9. 设置页：把「更新」相关重点内容写入，便于用户自查。

**C. 平台接入**
10. 评估 getbiji OpenAPI 的 skill / MCP 使用说明是否已用到、是否需要定期更新。

**D. 当前阻塞**
11. 用户已在 `session-c611cff5-d49a-4e69-b94f-f8a896b4b4e7` 修复运行失败 → **需先核验该修复**，再继续完成上述开发任务。

## 四、涉及文件路径

- `C:\dsh\dw-plugin\dsh-getbrain\docs\AGENT-BRIEF-SCHEMA.md`（新建）
- `C:\dsh\dw-plugin\dsh-getbrain\docs\REDUNDANCY-REPORT.md`（新建）
- `C:\dsh\dw-plugin\dsh-getbrain\README.md`（§0、§11.14(l)、§11.15）
- `C:\dsh\dw-plugin\dsh-getbrain\client.js`（locale key、空白面板修复）
- `C:\dsh\dw-plugin\dsh-getbrain\index.js`（宿主半、HTTP 路由）
- `C:\dsh\dw-plugin\dsh-getbrain\cordis.patch.yml`、`package.json`
- `C:\dsh\dw-plugin\dsh-getbrain\gn.py`（CLI）
- `C:\dsh\data-getbrain\current\`（本地镜像，4321 篇 `.md`，`source_dir` 即 `ids.json`）
- `C:\Users\franc\.dsh\.credentials.yaml`
- 会话源：`C:\Users\franc\.dsh\sessions\--C-dsh-dw-plugin--\session-4337429b-e34b-48f4-abde-d4993aa1b1e0\session.v4.jsonl.zstd`

**运行环境（重要）**：node `%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（v24.21.0）；python 同目录 `dependencies\python\python.exe`（3.12，含 numpy 2.3.5）。沙箱下 python **不能写入** `dsh-getbrain\` 子目录与临时目录、**不能**管道 stdio（EPERM）→ 语法检查用内存 `compile(src,p,'exec')`，文件操作走 harness 的 read/write/edit。
