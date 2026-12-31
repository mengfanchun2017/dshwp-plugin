# 记忆整理（截至 2026-11-29）

## 1. 工作区与仓库

- 主工作区：`C:\dsh\dw-plugin`（原 `C:\dsh\dshplug`）。
- monorepo 仓库：**`dswp-plugin`**（原 `dshplug`），公开。GitHub 改名后，旧 `dshplug` 地址与引用需整体更新（见待办）。
- 基础仓库：`C:\dsh\dw-base`（原 `C:\dsh\base`，仓库名 `dshwp-base`，**私有**，需认证）。
- 数据目录：`C:\dsh\data-getbrain`，与仓库同级、自动创建、**不进 Git**。
- 插件通过 `link:` 依赖挂载于 `C:\Users\franc\.dsh\profiles\desktop\package.json`。

## 2. B 机 / 新机器部署

**安装方式（已实测）**
- 可直接用 Git 地址安装，无需先 clone 到固定路径。`dsh-plugin-manager` 的 `parseInstallSpec`（`dsh-plugin-manager/lib/types/install-spec.js`）可解析：
  - `github:owner/repo#path:/<subdir>`
  - `.../repo#path:<subdir>`
  - `https://github.com/.../<repo>.git#path:<subdir>`
- 因是 monorepo，**安装必须带 `#path:`**。
- 命令形式：`dsh plugin --profile desktop add '<地址>'`。
- 前置条件：桌面版需先启动一次并**完全退出**（`--profile web` 无此限制）。
- GUI 与 CLI 两条安装路线可共存，最后一次安装生效。

**原可粘贴地址（仓库改名后需复核/替换 `dshplug` → `dswp-plugin`）**
- gitok：`github:mengfanchun2017/dshplug#path:/dsh-gitok`
- synchub：`https://github.com/mengfanchun2017/dshplug#path:dsh-synchub`

**B 机权威 7 步顺序**（`两机同步-操作手册.md`，以手册为准）
1. 安装 DSH → 2. clone 两仓库到 `C:\dsh\dw-plugin`、`C:\dsh\dw-base` → 3. 登录 GitHub → 4. 跑 `sync-plugins.ps1` → 5. 配 synchub → 6. 登录 gitok → 7. 重启。
- 注意：**gitok 在最后，不是最前**；用户原计划"先装 gitok + synchub 再跑脚本"与手册不符，已纠正。

**`sync-plugins.ps1`**：还原 `inside\profile-manifest.json` → 以 `link:` 依赖执行 `pnpm install`，安装前校验 link 目标，并追加 `pnpm-workspace.yaml`。参数：`-Export`、`-Check`、`-RepoRoot`、`-ManifestRel`。

**能力边界**：`dsh-synchub` 无法同步插件清单——`lib/index.js` 的 `surfaceEnabled()` 硬编码拒绝 `tier === 'danger'`。

## 3. synchub / Msynchub（`dsh-synchub`，显示名 Msynchub）

**架构决策**
- 配置与 session 同步强制合并为**单一仓库 `dsh-msynchub`**（原 `dsh-session` 改名）；不再保留双仓库和开关。
- GitHub 上的 **`dsh-config` 仓库已删除**；旧 `snapshots/`（29 个文件，2026-11-12）已清理。`dshwp-config` **不是**合并目标。
- 通道仓库分支统一为 `main`。
- 代码仓库同步：设置中可配置额外仓库，侧边栏显示状态并手动同步；`dswp-plugin`、`dw-base` 已接入。
- Session doctor **只做一件事**：报错时把 session 修到"可用"，其余（重复引用、空目录、归档）交给专业 session 管理插件。
- 不重建 `default-workspace` 的 44 个 session 注册（用户已确认恢复所需内容）。

**已完成**
- 设置页空白：`client.js` 缺逗号，已修复，新增 `test/render-smoke.cjs` 回归防护。
- 侧边栏改为仪表盘（待同步/落后/待推送数量、自动同步状态、手动按钮），用户确认可用。
- 性能：旧 `/status` 10.5–15.5 s、`/preflight` 37.6 s、`/self-check` 42.7 s，前端 30 s 超时；引入 `fast` 路径 + `FETCH_TTL_MS = 8000` + `FETCH_CACHE` 后 `/status?fast=1` 实测 **723 ms**。
- `dw-base` "无处提交" 已修复；侧边栏初次进入误报"未配置" 已修复。

**关键口径**
- 分支自适应：`DEFAULT_BRANCH = 'main'` 仅兜底；实际分支由 `branchOf()` 读 `.git/HEAD`，远端用 `probeBranch()` 走 `git ls-remote --symref origin HEAD`。
- `unsynced = 仓库未提交 + 本机未暂存`；新增 `payloadMissing`（`!existsSync(payloadDir)`）区分"零提交/从未暂存"，避免空仓库误显示"已对齐"。
- `pending` 不在轮询里算（扫全量文件 + 指纹太贵），只在 `opts.scan` 时计算，否则置 `null`。
- Windows 上每次 git 调用固定 80–120 ms，优化目标是**进程数**；`codeRepoState` 控制在 2–3 次 git 调用。

**技术事实**
- `$DSH_HOME` = `C:\Users\franc\.dsh`，是 DSH 家目录，不是插件工作目录；插件状态目录 `C:\Users\franc\.dsh\dsh-synchub`，其下 `repos\{config,sessions}` 与 `payload/`。
- 同步模型：`$DSH_HOME` →（暂存）→ `payload/` →（commit/push）→ `origin`。
- 认证：MinGit 2.56.0 + `wincred`；PAT 存于 Windows 凭据管理器 `LegacyGeneric:target=git:https://github.com`，`username=mengfanchun2017`，密码长度 40（经典 `ghp_`）。这是新机器缺的一环。
- `gitok` v0.3.11 提供 `gitok_bootstrap`（新机器一键修认证），另有 `doctor/list/verify/login/revoke/adopt/rotate/monitor`。
- Session 存储：`sessions\<munged-workspace-path>\<session-id>\session.v4.jsonl.zstd`；`.zstd` 为**多帧**（`session-7e2afa3c` 933 帧，1,738,834 B → 5,842,989 B / 1707 行）。`zlib.zstdDecompressSync` 只解第一帧，第一帧恰是 `{"type":"session",...}` 头，够做 header-only 读取。
- 路径 munging：`--` + 盘符 + `-` 分隔 + `--`，如 `C:\dsh\dw-base` → `--C-dsh-dw-base--`。**反向解码不可靠**，一律正向编码候选路径后比对。
- `workspace.json` 结构：`{unit, global:{initialized, defaultWorkspaceId, workspaceIds[], archivedSessionIds[], pinnedSessionIds[]}, tables:{workspaces:{<wsId>:{path,title,sessionIds[],createdAt,updatedAt}}}}`。
- 网络 git 开销：`ls-remote --symref` 3947 ms、`fetch --prune` 2766 ms；本地 `rev-parse` 130 ms、`status --porcelain -uno` 47 ms。
- `gh` CLI 未安装；GitHub API 走 REST `Invoke-WebRequest`，token 由 `git credential fill` 取，不打印。
- `.NET` 的 `[IO.File]::ReadAllText("相对路径")` 按进程 cwd 解析，不认 `Set-Location`，必须绝对路径。

## 4. getbrain / Mgetbrain（`dsh-getbrain`）

**目标与边界**
- Goal `goal-748b17f1-f068-4611-8db4-5a5ddad8cf27`，revision 3，phase `complete`，maxGoalRounds 40，activation `disarmed`；`resume` 被拒（`cannot resume goal ... from phase "complete"`）。
- Objective：补齐 Get笔记 的分类与知识管理短板（可拖拽、可回退、目标可选不必填 id、可删除且带提醒）；支持笔记全生命周期；让 AI Agent 可读取并据此创新；沉淀为可多人使用、可按知识库发布与检索的基础设施。
- ④ 在用户选定范围「本地全文检索 + 导出静态站点」下完成（v2.9.0）。
- **可信度污点**：曾把未完成的 ④ 误标 complete，用户发现后已纠正；后续结论须以复核为准。

**用户三处关键修正（架构级，必须遵守）**
1. **「多人」= 一个账号三个人，不是多租户**。改为 **persona/owner 归属轴**：我 / 孩子 / 老婆 / 共用 / 未知；否决账号体系、权限、冲突合并、审批流。维护分类主要仍是用户一人。
2. **平台 = Windows DSH App**，优先满足 Win App，兼容网页。根因：`dsh-harness-dev-context` 只注入 checkout 路径与 Web GUI URL，不含 App 版本/发行形态/平台 → 已把环境事实表写入 `~/.dsh/AGENTS.md`。
3. AGENTS.md 机制需官方解释，已写入文档。

**已完成 / 已修复**
- `client.js` 补齐 36 个缺失 locale key（zh/en 双份），修复**侧边栏 Mgetbrain 点击空白**的根因：错位未闭合的 `React.useEffect` 吞掉 17 个 hook。（此前"空白未定位"的阻塞已解除。）
- `renderUndo` 读错路径（`undo.data.list` → `undo.list`）；`renderApply` 无计划时不渲染撤销区；`setUndos` TDZ；真写成功后未刷新撤销列表。
- 颜色替换遗留 10 处多余括号已清零，改后 **0 处硬编码 `#fff`/`#000`**。
- 关键词抽取 v3：标点切句、禁虚词/数词开头、df>15% 剔泛词。
- `_book_of` 无书名返回 `None`；`cmd_resolve` 用 `[course] + ([book] if book) + [title]` 保证与树逐段对应。
- `README.md` 修正 §0 路径（`dshplug`→`dw-plugin`、"3 个 HTTP 路由"→22）、§11.14(l) `persona_mtime`→`persona_sig`，新增 §11.15。
- 当前版本：`package.json` / `list.json` = **2.10.0**。

**技术结论（有实测）**
- 三件套热更新：`index.js` 新增路由须重启 App 或 `plugin_manager set_plugin enabled:false→true`；`client.js` 刷页即可；`gn.py` 每次请求重拉，改完即生效。
- 路由判据：已注册 POST-only 路由对 GET 返回 **405**，缺失路由返回 **404**。
- 颜色 token：只有 `--dsw-alias-*` 是语义色；asar 内引用 155 个，实际定义 138 个，17 个 used-but-undefined。`var(--x)` 无定义 = 空 → 透明底 + 硬编码 `#fff` = 白底白字。安全前景色 `--dsw-alias-label-primary-foreground`；填充 `--dsw-alias-state-business-primary`。
- Get笔记 OpenAPI `https://openapi.biji.com`，前缀 `/open/api/v1`，约 2 QPS，`minInterval 0.55`。
- 发芽端点为官方只读：`GET /resource/note/sprout?id=` → 200；`POST` → 404；另 13 个 AI 候选端点全 404。
- 撤销按**状态收敛**实现，不做逆操作（`kb_batch_add` 只加不移，天真 `kb_remove` 会踢掉原有归属）。
- `runGn` 返回的 `code` 是**字符串**（`'OK'/'EXIT_N'/'TIMEOUT'`），只能判 `out.ok`。
- `detail` 真实结构 `{"note": {...}}`；`gn.py detail` 取**位置参数** note_id。
- `inventory` 树只有知识库层带 `id`；`courses/books/lectures` 只有 name/count。
- 笔记类型实测分布（4321 篇）：ref 3975、audio 66、plain_text 63、meeting 59、link 39、class_audio 37、internal_record 33、img_text 21、recorder_audio 16、local_audio 10、book 1、recorder_flash_audio 1。
- 中文检索：SQLite FTS5 可用；`unicode61` 把整段 CJK 当一个 token（「高考」0 命中），`trigram` 要求 ≥3 字 → 方案为**自算相邻 bigram** 入 FTS5，`snippet()` 不可用，另存 `meta.body` 自截片段。无 jieba/thulac/pkuseg。
- owner 由**本地计算**（平台无此字段）：枚举 我/孩子/老婆/共用/未知；4 级信号 手动钉死 999 > 知识库 +12 > 标题 +5×≤3 > 正文 +1×≤5；阈值 `PERSONA_MIN_SCORE = 5`，须**严格大于**第二名。推论：`by_owner` 中的 `共用` 只能来自 `personas.json` 手动钉死。
- CLI 独立跑写测试必失败（401）：凭证由宿主注入（`~/.dsh/.credentials.yaml` + env），`gn.py` 只读 env/settings/config.local.json。
- 数据目录 `C:\dsh\data-getbrain\current\`（本地镜像，4321 篇 `.md`，`source_dir` 即 `ids.json`）。

**文档交付**
- `docs/AGENT-BRIEF-SCHEMA.md`（约 200 行，12 节）：agent brief 12 个顶层字段 `ok`/`generated_at`/`scope`/`todos_total`/`todos_by_owner`/`todos`/`work_sources`/`recent_own_records`/`type_counts`/`own_topics`/`by_owner`/`reading_hint`；路由信封（`ok`/`data`/`output`）不属于提纯包。HTTP 默认值：`days` 0、`top` 12（≤50）、`recent` 10（≤50）；路由 `ok` 是进程退出码，不等于 `brief.ok`。
- `docs/REDUNDANCY-REPORT.md`（28,362 字节）：同名标签 **110 组**，109 组纯冗余、1 组需保留（「系统思维」）。110 组全部落在 `BOOKSPACE`（122 个库中 111 个书架、11 个自建库；自建库无重复）。109 组两边 `note_id` 集合完全相等（标签类型 `system`），覆盖 2162 篇，110 组合计 2163 篇（并集=求和，无重叠）。「系统思维」：书架 `0PX8ko40`（1 篇）⊂ 标签 `36129721`（4 篇，`ai` 类型），两边都保留。相邻发现：标签「AI」有两个 ID（`36117013` ai/21 篇、`36111209` manual/5 篇，交集 0）；`id_renamed` 为空。

**决策**
- 合并 = 读旧正文 → **写一条新笔记**，旧笔记不删（平台无合并接口；新笔记为全新 ID，引用会断）。
- 110 组重复**不要直接合并**（无合并接口、书架/system 标签很可能不可删、删除不可逆）→ 只能"择一保留 + 另一方停用/隐藏"。前置条件：先备份；一律按 ID 操作；先验证"不可删"；小批量试点。
- 诚实边界：待办只认 `### 待办事项` 小节的列表行；`--days` 会漏掉解析不出创建时间的笔记；`untagged`/`no_content_tag`/`no_kb` 口径不同不可相加；`todos_total` ≠ `todos` 长度正常；路由不暴露 `--into`/`--top-todos`。
- 数据不足（未实测）：`type_counts` 中 `type` 为 `null` 的键形态；`cmd_agent_brief()` 镜像目录缺失时的路由层表现；`why_samples[].why` 类型；`--into` 传绝对路径行为；`todos[].type` 缺 `or ""` 是否有意；system 标签/书架是否真不可删；标签外部引用；镜像时效（`ids.json` 2026-11-22、`kb_scopes` 2026-11-18）。

## 5. 通用平台事实

- 端口：GUI 49791 → **59439**，每次从 runtime context 读，勿硬编码。
- Node：`%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（v24.21.0），须裸跑（不接管道），否则沙箱报 `\\.\pipe\LOCAL\...` EPERM。
- Python：同目录 `dependencies\python\python.exe`（3.12，含 numpy 2.3.5）。沙箱下 python **不能写入** `dsh-getbrain\` 子目录与临时目录、**不能**管道 stdio（EPERM）→ 语法检查用内存 `compile(src,p,'exec')`，文件操作走 harness 的 read/write/edit。
- DSH 版本：`0.2.2-rc.5`（ProductVersion 0.2.2.0），profile `desktop`，Windows。
- **硬边界**：不由助手执行 `plugpush.ps1` / `install.ps1` / `git push` / `npm publish`。
- **禁止触碰** `dsh-getbrain`：不加 `.tmp-*` gitignore 规则、不删其 `.tmp-*` 文件，`gn.py` 保持未提交状态（用户另一 session 处理中）。

## 6. 待办汇总

**仓库 / 部署**
- [ ] 更新 `dsh-gitok/BOOTSTRAP.md`、`dsh-synchub/BOOTSTRAP.md`：两插件关系、复制地址给 DSH 安装（含完整地址与 `dsh plugin ... add` 命令）、可被搜索到、明确的完成判据/勾选清单。**（2026-11-25 提出，未见完成确认）**
- [ ] 清理仓库残留探针文件（仍未跟踪）：`_probe-anon1.txt`、`_probe-anon2.txt`、`_probe-empty.gitconfig`、`_probe-gitspec.txt`、`_probe-installspec.js`、`_probe-pm.txt`、`_probe-spec-test.txt`、`_probe-pnpm-git.log`、目录 `_probe-gitinstall\`（含 `.pnpm-store`）。
- [ ] 更新 `dswp-plugin`（原 `dshplug`）改名后的相关配置、引用、地址与命名。
- [ ] 对齐 `dshwp-config` 与 `dswp-plugin` 在 synchub 中的设置位置。
- [ ] 新机器 Bootstrap 文档（家用机装 synchub + gitok + 拉取 `dswp-plugin`/`dw-base`）。

**synchub**
- [ ] `sessiondoctor-smoke.cjs` 测试（"任务7"）。
- [ ] 侧边栏刷新节流：未到刷新时间复用上次结果，显示"上次检查时间"，与 20 分钟空闲策略合并简化。
- [ ] 设置中支持添加任意路径代码仓库（非 `C:\dsh` 下），侧边栏显示并触发同步。
- [ ] 把 `$DSH_HOME` 含义、`dw-base` 曾误报"同步成功"的原因沉淀进 README/Bootstrap。
- [ ] 待确认：各工作区 `agent.md` 等记忆文件是否纳入 `dsh-msynchub`；已开启的其他 GitHub 同步是否会造成重复；"清理"的具体范围。
- [ ] 先查看 `session-85cb7c21-57a0-4ff5-8757-c1b61e8595ef` 对 synchub 的修改再继续；其他 session 也在加功能，改动前先列清正在做的内容。

**getbrain**
- [ ] **先核验** `session-c611cff5-d49a-4e69-b94f-f8a896b4b4e7` 中的运行失败修复，再继续开发。
- [ ] 交互：笔记页加"点击复制 ID"；菜单整合为单一入口（归整一批 / 一次归完未归库的 / 执行·回退 / 让 AI 帮我想 / 看库的情况 / 分类调整 / 自动归类 / 确认执行 / AI 动作 / 笔记现状 / 执行日志）；树上勾选后直接出现合并/删除/预览；笔记正文预览；先调研真实知识库结构再定展示；调研拖动排序/移动可行性。
- [ ] 功能归并：分析"自动归类"与"AI 动作"能否合并；精简自动归类展示、重写干跑引导、讲清"先干跑后确认"；设置页写入"更新"重点内容。
- [ ] 评估 getbiji OpenAPI 的 skill/MCP 使用说明是否已用到、是否需定期更新。
- [ ] 文档遗留：`list.json` description 仍旧文案；`HANDOFF-2026-11-18.md` 与 `docs/PKM-THEORY.md` 仍写 4053（与 4052 冲突）；单关键词阈值降为 5 的过判风险未入文档；`personas`(368) 与 `agent-brief by_owner`(77) 两口径易误读；`find` 因 `state\index.db` 被占用报 `database is locked` 未写说明；「111 书架 + 约 1836 未归类」未复核；`共用` 实际自己记的为 0 篇。
- [ ] 用户尚未审阅：README §11.14、SKILL.md、PKM-ROADMAP.md 本轮增补。
## 2026-12-04 归档：session-e617aefb-fa77-48f0-84e6-8d7c8bde9c9e

- 工作区：dw-plugin
- 模型：deepseek-account/deepseek-flash

# 会话归档：synchub 记忆管理功能

## 结论

该方案已被接受，并升级为 goal，进入分阶段实施。已经确定的核心决策包括：四层记忆地图、记忆落点统一、归档触发总结、memory 同步面、侧边栏编辑、整理记忆（手动和定时）。

> 注：会话中未见对可行性风险、否决项或性能代价的逐条评审记录；以下仅为已确认决策与执行状态。

## 已确定的设计决策

1. **记忆地图（只读）**：在侧边栏与设置页列出四层记忆。
   - 用户全局规则：`~/.dsh/AGENTS.md`、`~/.agents/AGENTS.md`
   - 项目规则：`<项目根>` 到 cwd 的每层 `AGENTS.md`/`CLAUDE.md` 与 `*.local.md`
   - 技能：`<projectRoot>/.dsh/skills`、`.agents/skills`，以及用户级 `~/.dsh/skills`、`~/.agents/skills`
   - 会话日志
   - 每行展示：路径 / 作用域 / 大小 / 是否纳入同步 / 归属工作区
2. **记忆落点统一**
   - 工作区级：`<workspace>/memory/`（不再放 `docs/` 下）
   - 用户级：`~/.dsh/memory/USER.md`（位置不变，纳入 synchub）
3. **归档触发总结**
   - 监听 `workspace/session-archived` 事件
   - 每个工作区对应一个开关，开启后归档时读取会话（zstd 多帧）并用 `ctx.llm` 总结
   - 写入对应的 `<workspace>/memory/`
4. **纳入同步**：新增 memory surface，把工作区 `memory/` 与用户级 `memory/` 纳入 synchub payload
5. **侧边栏查看 + 编辑**：编辑经由备份和确认机制；配置仍归设置页
6. **整理记忆**：对范围内的文档和 session 进行梳理后更新，支持手动与定时（`setInterval`，参照 `autoPushTick`）
7. **配置与注入**：`DEFAULTS`/`mergeConfig` 新增 memory 段；`inject` 增加 `workspaceRegistry`/`llm`/`sessions`（llm 可选降级）
8. **修订 ADR**：修订 ADR-006/015 为新策略（结论→理由→反面代价→已否决方案）
9. **测试**：覆盖初始态与失败态
10. **文档**：README/BOOTSTRAP/ADR/list.json/package.json 版本号

## 技能读取范围（已确认）

- 用户级 `~/.dsh/skills`：所有工作区均可读
- 项目级 `<项目>/.dsh/skills`、`<项目>/.agents/skills`：仅该项目可读，项目之间互不可读

## 分阶段实施

1. 记忆地图（只读）
2. 归档总结 + memory 同步面
3. 整理记忆
4. 侧边栏编辑

## 待办

- 按阶段继续执行 goal（当前处于早期轮次，尚未完成）
- 每阶段完成后验证初始态与失败态
- 同批更新文档与版本号
- 修订 ADR-006/015

## 涉及文件路径

- `~/.dsh/AGENTS.md`、`~/.agents/AGENTS.md`
- `~/.dsh/skills`、`~/.agents/skills`
- `<projectRoot>/.dsh/skills`、`<projectRoot>/.agents/skills`
- `<workspace>/memory/`
- `~/.dsh/memory/USER.md`
- `docs/session-notes/`（既有同源思路）
- ADR-006、ADR-015
- README、BOOTSTRAP、ADR、`list.json`、`package.json`

## 未决/未记录

- `~/.agents/AGENTS.md` 的“预留”含义：会话中提问但无明确结论
- `AGENTS.local.md`/`CLAUDE.local.md` 与无 local 版本的差异：已归入项目规则层，但具体语义未在归档中展开
## 2026-12-08 归档：session-f38b87df-6c6f-499e-8613-4b646136e713

- 工作区：dw-plugin
- 模型：deepseek-account/deepseek-flash

# 会话归档

## 背景与结论
- 涉及标识：`@local/mcp-localfood`（v1.0.0 · 本地开发）；路径 `…/dw-base/demo-localfood`。
- 用户对 `demo-localfood` 的来源说明：此前询问“有哪些 MCP”时，本意是**从插件市场安装**，但实际用了 **Local 方式**安装，因而产生该本地 demo。
- 决策：**Local 方式仅用于用户自己开发和 Demo**，不要与“从插件市场安装”混为一谈。
- 决策：**所有 demo 默认都不加入**（默认不引入任何 demo）。

## 待办
- [ ] 搜索高德（Amap）相关 MCP 在**插件市场**中都有哪些，并整理官方说明/详细总结给用户。
- [ ] 待用户确认后，再从**插件市场**安装（不要走 Local）。
- [ ] 研究输入时右侧键盘栏中麦克风的**启动方式**，以及是否能与键盘绑定快捷键。

## 已知事实（输入设备）
- 实体键盘设置中**没有**“映射键”设置，进入即布局。
- 现有选项仅 4 项：
  1. 使用屏幕键盘
  2. 键盘快捷键（此处不可修改）
  3. 辅助键
  4. 指针速度
- 输入时右侧出现键盘栏，点开后有麦克风；用户已测试其可输入，但不确定是否为正确入口。

## 未决/未提供
- 麦克风快捷键的具体方案：未确定。
- 高德 MCP 插件市场的搜索结果与官方细节：尚未给出。
## 2026-12-17 归档：session-87979b85-9bb8-4fe0-a895-f565e92aea7c

- 工作区：dw-plugin
- 模型：deepseek-account/deepseek-flash

# 会话归档：DSH 插件 `dsh-synchub`（界面名 Msynchub）

> 注：本轮用户没有提出新问题，第 7、8 轮用户只回复「继续」，第 9 轮没有用户内容，因此按上文记录整理。

## 1. 已确定的结论与决策

**代码仓库同步**
- 同步流程固定为：**先提交 → 再 `pull --rebase` → 最后 `push`**；发生冲突时停止并保留现场，等待用户处理，不静默覆盖改动。
- 仓库名称可以留空，留空时自动使用目录名；仓库路径必须是绝对路径，并且该路径在磁盘上确实存在。
- 自动提交的触发条件与空闲自动上传相互独立：自动提交只判断距上次提交过了多久，没有改动就不提交，也不联网。
- 实际参数（来自界面显示）：**定时自动提交 60 分钟一次；空闲自动同步约 20 分钟触发**。这是两个不同的时间阈值；用户曾误以为两者都是 60 分钟或都是 20 分钟，需要在界面上明确区分。
- 已登记仓库（界面显示 3 个）：
  - `dshwp-plugin` — `C:\dsh\dw-plugin`（master）
  - `dshwp-base` — `C:\dsh\dw-base`（main）
  - `dshwp-plugin` — `C:\dsh\dshplug`
  - `dw-meshwork` — 路径没有在对话中给出，属于新增仓库
- 自动发现候选：扫描 `C:\dsh` 下的 git 仓库作为候选；已登记仓库在候选列表中应显示为**已勾选**（不再是灰色不可点的空框）；用户需要时可手动输入其他路径。

**同步范围（已经划定的边界，目的是精简界面、避免误解）**
- **不**同步其他插件的配置；尤其**不**同步大模型 API key 及有关内容，每台机器各自配置。
- **不**同步 `tree` 等账号登录态；这些本来就没有同步，相关条目全部从界面去掉。
- 插件自身带有导出、导入功能（如 dsh-tree）的，不纳入此处。
- 技能同步：用户先要求去掉，随后自行纠正为**保留**，要求技能在同步仓库中有清晰的位置，架构也要优化，让人一眼看出技能在哪里，并且能在仓库里自行查到。
- 插件同步（其他插件本身的安装、分发）：已确定**不在本插件处理**，改由 DSH 插件市场完成；需要在 **ADR-046** 中记录“插件同步已移除”，并相应简化本插件功能。

**提示与状态等级**
- 历史失败（如 `remote-unreachable: all`）不应长期挂成黄色或红色徽标；只有在**当前确实同步失败**时才出现黄点或红点。
- 历史失败且现在已同步正常时，降级为 `info`，文案例如“上次自动同步没跑（…）；现在已同步正常，不用处理”。
- `state`、`never` 类提醒由 `warn` 降为 `info`。
- 与「开工检查」重复的提醒不重复显示。

**界面组织**
- 侧边栏曾重构为三组：`需要你处理`、`日常同步`、`详情与维护`（组提示语为“排查、换机、开发环境”）。
- 但用户反馈，左侧这两个组标题占用过多空间且没有内容显示，因此布局需要继续改进并折叠。

## 2. 已经实施的代码改动（据前文摘要）
- `C:\dsh\dw-plugin\dsh-synchub\lib\client.js`（约 2270→2300 行）
  - 用 `groupHead` 将侧边栏分为三组，并新增 CSS：`.dsc .group`、`.g-name`、`.g-hint`、`.group.needs/.daily/.maint`、`.hint-neutral`、`.card.quiet`。
  - 调整 `deriveAlerts(own)` 第 ⑤ 项：当 `cleanNow = behind===0 && ahead===0 && unsynced===0 && pending===0 && noPayload.length===0` 且 `wasSkip`（`skipped===true` 或 reason 匹配 `behind-remote|remote-unreachable`）时，降级为 `info`。
  - 当 `stepsWillShow = Boolean(pre && pre.todo > 0)` 时，`coveredBySteps` 改为条件集合：待办>0 时覆盖 `remote/behind/ahead/dirty/switch`，否则只覆盖 `remote/switch`。
- 冒烟测试：`test/*-smoke.cjs`，共 17 个套件，用 DSH 自带 Node 运行。
- 更新通道确认（改动 `src` 不需要重启应用）：`client.js` 走 `dsh-client-hmr` 500ms 轮询；`index.js` 走 `dsh-hmr` 根监听，同进程热重载；`cordis.patch.yml` 走 `watchConfig`。

## 3. 待办（尚未完成或仍需核实）
1. **状态显示不一致**：顶部显示“✓ 已同步，不用管”，但 `dshwp-base` 显示“! 0 未提交 · 1 领先”。需要解释并统一两者的计算方式（`ahead` 应计入总览），或更改展示方式。
2. **状态过期**：两次点击相差约 3 分钟，之前的结果就消失，需要重新检查。按对话，结果应在 20 分钟内沿用以免等待；需要修复状态的缓存与持久化。
3. **「新主机安装（复制地址）」文案有误**：页面提示“本仓库没配 git remote（或不是扁平 dshplug 布局），无法给出 git 安装地址”；用户确认 Git 与 GCM 认证正常，可以连通，因此要排查 remote 推导逻辑或提示文案。`#path:dsh-synchub` 的必要性说明目前正确：dshplug 是多插件 monorepo，仓库根不是 bundle。
4. **侧边栏组头布局**：`日常同步`、`详情与维护 / 排查 / 换机 / 开发环境` 占据左侧空间且没有内容显示，需要压缩或折叠，使其更简洁。
5. **更新 ADR-046**：写明插件同步已经移除，改用插件市场，本插件只负责代码仓库同步、技能和 HMR 等核心功能。
6. 侧边栏整体信息组织再审：减少黄字与符号噪音，让用户看到的信息更准确、更有逻辑。
7. 自动发现候选的交互收尾：已登记仓库显示为已勾选状态，并修正“自动发现”该行左右分隔的样式。
8. 用户第 7、8 轮只回复「继续」，上述第 1–4 项仍在进行中。

## 4. 涉及的文件与路径
- 插件源码：`C:\dsh\dw-plugin\dsh-synchub\`
  - `lib\index.js`（Host 侧，`webServer.register`，`kind: 'exact'`，拒绝 `sec-fetch-site: cross-site`）
  - `lib\client.js`（浏览器侧，`window.__ModuleLoader__.load({id, factory})`）
  - `lib\sessionlog.js`（`decodeSessionLog`，解码 zstd 多帧 JSONL 会话日志）
  - `test\*-smoke.cjs`（17 个冒烟测试套件）
- 配置：`$DSH_HOME\dsh-synchub\config.json`（`mergeConfig(DEFAULTS, patch)`）
- 同步工作副本：`~/.dsh/dsh-synchub/repos/all/`，镜像目录 `dsh-home/`
- 日志：`~/.dsh/logs/dsh-synchub-boot.log`
- 仓库登记路径：`C:\dsh\dw-plugin`、`C:\dsh\dw-base`、`C:\dsh\dshplug`；新增 `dw-meshwork` 的路径未知
- 版本：插件 v0.20.0；相关决策编号 ADR-046

## 5. 需要澄清或注意的事项
- 用户引用的 session `session-1428c2a5-67ec-4e8b-9567-76449896efdb` 实际内容是 `dsh-getbrain` 的 `__ModuleLoader__` 注册失败与 HMR 配置，**不包含**插件同步移除的结论；插件同步移除的决定是在本会话（ADR-046、v0.20.0）中做出的。后续引用该 session 时不要混淆。
- `gitRetry(cwd, args, timeout, tries)`：只重试网络类失败；push 重试 3 次，读类（fetch、ls-remote）重试 2 次，按 `GIT_TRANSIENT` 正则识别。
## 2026-12-28 归档：session-c990b2d3-01ac-4f80-81b2-0d205294a327

- 工作区：dw-plugin
- 模型：deepseek-account/deepseek-flash

# 会话归档

## 用户请求
- 用户报告：当前工作空间中自己开发的 `M*` 插件均与新版本 `dsh` 不兼容，要求修复。

## 确定的结论
- 已确认的问题范围：自研 `M*` 插件与新版本 `dsh` 不兼容。
- 当前会话未提供工作空间路径、具体插件列表、`dsh` 版本、兼容性变更说明或报错日志。
- 因此，暂时无法确定具体插件及修复方案。

## 决策与理由
- 暂不给出具体修复结论：缺少可定位插件和复现问题的信息。

## 待办
- [ ] 提供或定位当前工作空间路径。
- [ ] 列出所有 `M*` 插件及其路径。
- [ ] 确认新版本 `dsh` 的版本号与兼容性变更。
- [ ] 收集插件加载或运行时的报错日志。
- [ ] 逐个修复 `M*` 插件并做回归验证。

## 涉及的文件路径
- 未提供。
## 2026-12-28 归档：session-adab5866-b78b-4e57-af0c-2278b443f983

- 工作区：dw-plugin
- 模型：deepseek-account/deepseek-flash

# 会话归档

## 状态
- 当前仅有用户提出的问题与待办，尚无助手确认的结论、修复结果或验证结果。
- 用户要求“把这两件事做好”，但“两件事”的具体拆分未明确；从上下文看涉及：定时发送按钮问题、MThink Hub 同步错误。

## 已确认信息
- 更新版定时发送：默认有时会选到 `18:01`，用户认为这没有问题。
- 用户报告：输入完成后设定时间，再点右侧箭头发送按钮点不动/点不过去，怀疑存在问题。
- 用户报告：MThink Hub 中存在很多“没同步”之类错误，要求检查并修复。
- 用户提出可能原因：是否因为“没到 22 秒自动重复”导致该错误，要求修复后继续检查根因。
- 用户认为“东西很多，好像是功能有问题”，要求进一步核查功能异常。

## 待办
1. 检查定时发送右侧箭头按钮在设定时间后无法点击的问题。
2. 确认更新版本是否已推送到用户仓库。
3. 确认按 AI AGT DS-Hub Plugin 指导当前能否安装到最新版。
4. 检查 MThink Hub 中“没同步”类错误的具体内容并修复。
5. 修复后分析错误发生原因，验证是否与“未到 22 秒自动重复”有关。
6. 进一步排查“东西很多、好像功能有问题”的功能异常。

## 涉及文件路径
- 未提供具体文件路径。
## 2026-12-31 归档：session-83703629-a415-47e3-9bac-54d2c65c7ae1

- 工作区：dw-plugin
- 模型：deepseek-account/deepseek-flash

## 结论与决策

- **ds-plugin 配置排除 `*.pptx`**：不将 `*.pptx` 上传；这是用户明确的配置要求。
- **理由**：误在此 session 中生成了个人 PPT 文件，需避免个人文件外泄或被上传。
- **生效范围**：仅针对 `*.pptx`，未提及其他类型。

## 待办

1. **删除误生成的个人 PPT 文件**：该文件是此 session 中生成的；具体文件名和路径未在对话中给出，需先确认路径再删除。
2. **更新 ds-plugin 配置**：添加上传排除规则 `*.pptx`。
3. （可选）确认配置生效后，后续不再上传 `*.pptx`。

## 涉及文件与路径

- 排除模式：`*.pptx`
- ds-plugin 配置文件路径：**未提供**（对话中未给出）
- 待删除 PPT 文件路径：**未提供**（对话中未给出）

> 注：以上两项路径在对话中未明确，未做推断。
