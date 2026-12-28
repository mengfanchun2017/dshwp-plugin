# registry/ — 提交到 awesome-dsh-plugin（dshmarket 的收录源）的条目

dshmarket 的目录来自社区列表 [`awesome-dsh-plugin`](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)。它**不收**插件条目 PR，要收录插件得向那边提 PR：在 `data/plugins/` 下加一个 YAML 文件，文件名由 url 推出（`<owner>__<repo>--<subdir>.yml`），每个 PR 最多 3 条。

这里是本仓库六个 active 插件的条目副本，文件名与上游 `data/plugins/` 里应添加的文件名一致。提交记录（2026-12-28 核对）：

| 插件 | 分类 | 上游 PR |
|---|---|---|
| dsh-schedule | workflow | [#25973](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/25973)（已合并） |
| dsh-gitok / dsh-synchub / dsh-getbrain | security / workflow / memory | [#26046](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/26046)（已合并） |
| dsh-larkcli / dsh-mailhub | notify / identity | [#26047](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/26047)（已合并） |
| dsh-gitok / dsh-synchub 描述更新 | security / workflow | [#27419](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/27419)（2026-12-28 新建；写明与官方 DSH 的分工，配合 Mgitok 0.4.7 / Msynchub 0.29.0） |

## 规则速查

- `url` 必须指到**子目录**：`https://github.com/mengfanchun2017/dshwp-plugin/tree/master/<插件>`（monorepo 根没有 `dsh.bundle`）。
- `name` = `mengfanchun2017/dshwp-plugin#<插件>`（owner/repo#子目录名）。
- `category` 取上游白名单之一：agi ui usage theme model identity session memory tools wsl browser vision voice docs skill workflow git notify dev security remote market fun。
- `description.en` 必填、单行、≤500 字符左右；`zh` 可选；含 `: ` 必须加引号（本目录全部用单引号）。
- 不要手改上游 README（自动生成）；一个 PR ≤3 条；条目文件不要放注释。
- 仓库前置：公开、≥1 天（本仓库 2026-11-11 创建）、有 `dsh-plugin` topic、子目录 package.json 声明 `dsh.bundle.patch`。

## 验证

在 `awesome-dsh-plugin` 仓库里 `npm ci && node scripts/generate-readme.mjs` 会跑同一套条目校验；本仓库顶层 `.github` 无 CI。上传前可先把条目文件复制到上游 `data/plugins/` 用本地 `scripts/lib/entries.mjs` 的 `readEntries/validateEntries` 检查（6 条 0 problems）。

## 提交 PR 的做法（记录）

1. fork `awesome-dsh-plugin/awesome-dsh-plugin`，在 `main` 上建新分支（基于最新 main），只新增/更新对应 YAML 文件，不动其他条目与 README。
2. 每个 PR 最多 3 条：① dsh-gitok + dsh-synchub + dsh-getbrain；② dsh-larkcli + dsh-mailhub；dsh-schedule 单独已提。
3. PR 标题 `Add mengfanchun2017/dshwp-plugin#<插件> (...)`；正文写清插件做什么、分类理由、是否破坏性行为、无构建/依赖情况。
4. 等 `PR check` 与 `Submission gate` 两个检查；gate 绿后等维护者人工合并；合并后市场/站点自动收录（通常一天内）；`workflow_dispatch` 不会手动触发上游构建。
