# DSH 插件发布状态

> 由 `tools/release-status.mjs` 纯脚本生成，不调用模型、不消耗 token。计划任务：**DSH-Plugin-Release-Status**，每天 12:01（Asia/Shanghai）。
> 上次运行：**2026/12/28 14:01**（Asia/Shanghai）  
> 手动立即刷新：`powershell -NoProfile -ExecutionPolicy Bypass -File C:\dsh\dw-plugin\tools\release-status-task.ps1`

## 结论

- GitHub master = `39f0533`；本地 HEAD = `39f0533`（0 领先 / 0 落后）。
- 插件 7 个：已收录 DSH 市场 6 个，未收录 1 个（dsh-office）。
- 待合并市场 PR：[#27419](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/27419) Update Mgitok and Msynchub descriptions (official DSH division)（mergeable=clean，检查 2 项通过）
- git fetch 失败（已改用 GitHub API 读取 master，远端版本仍按最新读取）：Command failed: C:\Users\franc\AppData\Local\Programs\MinGit\cmd\git.exe fetch --quiet origin master

**读法（重要）**：awesome-dsh-plugin 条目只写 `url / name / category / description`，**不锁定版本**；dshmarket 打开卡片/检查更新时读的是 **GitHub master 上该插件的 `package.json`**。所以「市场当前可见」= 已收录时的 GitHub master 版本；条目 PR 的「提交/合并时版本」记录的是当时插件版本，只用于对照「条目是哪一版时收录/改描述的」。

## 发布状态表

| 插件 | 本地最新 | 已推送 GitHub master | 提交给市场（待审 PR，提交时版本） | 已合并 PR（合并时版本） | 市场当前可见 | 需要留意 |
|---|---|---|---|---|---|---|
| dsh-getbrain | 2.24.2 | 2.24.2 | — | [#26046](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/26046) 2026/12/25（2.24.1） | 2.24.2 | 正常 |
| dsh-gitok | 0.4.7 | 0.4.7 | [#27419](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/27419) 待合并（0.4.7） | [#26046](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/26046) 2026/12/25（0.4.5） | 0.4.7 | 市场 PR #27419 待合并（clean） |
| dsh-larkcli | 0.2.7 | 0.2.7 | — | [#26047](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/26047) 2026/12/25（0.2.6） | 0.2.7 | 正常 |
| dsh-mailhub | 0.1.2 | 0.1.2 | — | [#26047](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/26047) 2026/12/25（0.1.0） | 0.1.2 | 正常 |
| dsh-office | 0.2.0（未提交 1） | 未推送 | — | — | 未收录 | 工作区有 1 处未提交改动；GitHub master 上还没有这个插件（未推送）；尚未收录到 DSH 市场（awesome-dsh-plugin 无条目） |
| dsh-schedule | 0.2.4 | 0.2.4 | — | [#25973](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/25973) 2026/12/25（0.2.3） | 0.2.4 | 正常 |
| dsh-synchub | 0.29.0 | 0.29.0 | [#27419](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/27419) 待合并（0.29.0） | [#26046](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/26046) 2026/12/25（0.27.1） | 0.29.0 | 市场 PR #27419 待合并（clean） |


## 口径说明

1. **本地最新版本**：`list.json` 里 `status=active` 的插件 + 顶层 `dsh-*` 中声明了 `dsh.bundle` 的包，读各自 `package.json`；括号里的「未提交 N」是 `git status` 该目录的改动条数。
2. **已推送 GitHub master**：`raw.githubusercontent.com/.../master/<插件>/package.json` 的版本；`master` 提交见结论段的短 SHA。
3. **提交给市场的版本（待审 PR）**：`mengfanchun2017` 在 awesome-dsh-plugin 里开的、改了 `data/plugins/...--<插件>.yml` 的 open PR；版本 = PR `created_at` 当时 `origin/master` 上该插件的 `package.json` 版本。
4. **已合并 PR 的版本**：同上，取 `merged_at` 当时 `origin/master` 上的版本。PR 只改条目 YAML，不改插件代码，所以它和你当天的最新版本可能不同——这是历史对照，不是「市场只给旧版」。
5. **市场当前可见**：条目已收录 → 读 GitHub master 当前版本；条目未收录 → `未收录`。市场目录每日构建，刚推的新版本可能滞后一天，dshmarket 会按 GitHub 的最新 package.json 判定更新。

## 最近运行

| 时间 | 本地 HEAD | master | 领先/落后 | 市场已收录/总插件 | 待审 PR |
|---|---|---|---|---|---|
| 2026/12/28 14:01 | `39f0533` | `39f0533` | 0/0 | 6/7 | #27419 |
| 2026/12/28 14:00 | `81979f7` | `81979f7` | 0/0 | 6/7 | #27419 |
| 2026/12/28 13:59 | `81979f7` | `81979f7` | 0/0 | 6/7 | #27419 |
| 2026/12/28 13:58 | `81979f7` | `81979f7` | 0/0 | 6/7 | #27419 |
| 2026/12/28 13:58 | `81979f7` | `81979f7` | 0/0 | 6/7 | #27419 |
| 2026/12/28 13:56 | `81979f7` | `81979f7` | 0/0 | 6/7 | #27419 |

状态 JSON：`release-status.json`；运行日志：`C:\Users\franc\.dsh\logs\release-status.log`。
