# 项目规则（`C:\dsh\dw-plugin`）

> 本文件只写**这个仓库**成立的规则。跨仓库的通用规则在 `~/.dsh/AGENTS.md`，不要在这里重复。
> 新会话立即生效，不需要重启。

---

## 1. 工具调用参数 JSON 写坏时，不会有任何自动重试（2026-11-29 源码实查）

**现象**：`Tool call "edit": Expected ':' after property name in JSON at position 26`。

**这不是权限问题、不是插件问题，是模型生成的工具参数 JSON 本身不合法。**

### 完整链路（`app.asar` 源码）

| 环节 | 位置 | 行为 |
|---|---|---|
| ① 解析 | `@earendil-works/pi-ai/dist/utils/json-parse.js` → `parseToolCallArguments()` | `JSON.parse` 失败 → 试 `repairJson()` → 再失败则 `arguments = {}` + `argumentsError` |
| ② 修复器只治两类病 | 同文件的 `repairJson()` | **只**修「字符串里的裸控制字符」和「非法转义符」。**不修**漏冒号、漏逗号、括号不配对 |
| ③ 校验抛错 | `dist/utils/validation.js` → `validateToolArguments()` | `if (toolCall.argumentsError) throw ...` |
| ④ 转成 LLM 错误 | `@deepseek-ai/dsh-llm-pi-ai/lib/index.js` → `toStreamChunks()` | `throw new LlmError(argumentsError, "MALFORMED_RESPONSE")` |
| ⑤ 重试策略 | `@deepseek-ai/dsh-llm/lib/types/retry-policy.js` | 默认 `DEFAULT_RETRYABLE_CODES = [EMPTY_RESPONSE, RATE_LIMIT, SERVER, TIMEOUT, TRANSPORT]` —— **不含 `MALFORMED_RESPONSE`** |

所以 `Expected ':'` 这类错误**一次都不会重试**，下一次只能靠模型自己重发。

### 关键概念：`retryChoice` ≠ 默认重试

`dsh-llm/lib/index.js` 原文注释：

> An entry marked `retryChoice` is offered as a choice for a provider retry policy's `retryableCodes`;
> **being a choice does not make a code retried by default.**

`MALFORMED_RESPONSE` 标了 `retryChoice: true`，意思是「**可以**被选进重试列表」，不是「默认会重试」。

### 谁执行重试

`@deepseek-ai/dsh-llm-retry` 插件（`lib/index.js`，`ctx.on('agent/request-error', ...)`）。
它由 **`dsh-base` bundle 默认启用**（`dsh-base/cordis.patch.yml` 有 `- id: llm-retry`）。
**profile 的 `cordis.patch.yml` 里搜不到它，不代表没启用**——它来自 bundle 层。
插件自身 `Config = z.object({})`，不给它配东西；策略由**各 provider** 提供。

---

## 2. `retryPolicy` 到底写在哪：三个插件三种规矩（别照抄）

| 插件 | 写在哪 | 能否配置 | 证据 |
|---|---|---|---|
| `@deepseek-ai/dsh-llm-deepseek` | `config.retryPolicy`（**顶层**） | ✅ 能 | `resolveRetryPolicy(config.retryPolicy, "llm-deepseek: retryPolicy")` |
| `@deepseek-ai/dsh-llm-pi-ai` | `config.providers.<name>.retryPolicy` | ✅ 能 | `profile` schema 含 `retryPolicy: RetryPolicySchema` |
| `dsh-connect-workbuddy` | —— | ❌ **写死**（已本地 patch） | 原 `retryPolicy: resolveRetryPolicy(void 0, ...)`，且 `Config` 里没有 `retryPolicy` 字段 |
| `dsh-connect-trae` | —— | ❌ **写死**（已本地 patch） | 同上；`Config = z.object({...})` 里没有 `retryPolicy` 字段，只能改源码 |

**`void 0` = 一律用默认值**（`maxRetries: 5`，`retryableCodes` 不含 `MALFORMED_RESPONSE`）。

> **踩过的坑**：曾在 `dsh-connect-qoder` 的 config 里看到一段 `retry: maxRetries: 0`，
> 差点以为那是全局重试开关。它只是 qoder 自己的账号池配置，跟模型调用重试无关。
> **看 `retry`/`retryPolicy` 必须先确认它属于哪个插件、哪个层级。**

### 本机现值（2026-12-13 修订）：官方已修，本地 retry 补丁**作废**

**背景**：2026-12-13 DSH 升到 0.3.0-rc.1，两个 provider 因 peer 范围 `<0.3.0-0` 被拒，
已重装为 `dsh-connect-trae@4.19.20` 与 `dsh-connect-workbuddy@5.39.0`（全新安装，
旧的 `index.js.bak-20261130-retry` 与本地 patch 随旧版本一起没了，**也不需要再打**）。

**为什么不用打了**（源码实查 `app.asar/dsh/node_modules/@deepseek-ai/dsh-llm/lib/types/retry-policy.js`）：

- 0.3.0-rc.1 的 `DEFAULT_RETRYABLE_CODES` **已含 `INVALID_TOOL_ARGUMENTS`**。
- 对应升级指南 v0.2.3-alpha.2「Invalid tool arguments error code」：无效工具参数改以
  `INVALID_TOOL_ARGUMENTS` 失败（不再是 `MALFORMED_RESPONSE`），且**默认重试策略会重试它**。
- 两个 provider 新版仍是 `resolveRetryPolicy(void 0, ...)`（走默认），即已获得该行为。

**所以现状是**：两处 provider 源码未 patch、无需 patch。

> 历史记录（2026-11-30 时代）：当时默认策略不含 `MALFORMED_RESPONSE`，本机 patch 过
> trae/workbuddy 两份 `lib/index.js`（把 `resolveRetryPolicy(void 0)` 换成显式对象只加该码）。
> 插件每次升级都会覆盖该 patch —— 这次升级后官方已修，不再重复。
---

## 3. 改 `cordis.patch.yml` 的硬规矩

- **改前必须备份**：`Copy-Item $p "$p.bak-<日期>"`。这个文件写坏 = 整个 profile 起不来。
- **改完必须解析验证**（没有 pyyaml，用 asar 里的 js-yaml）：

```powershell
$f=".s.cjs"
@'
const fs=require('fs'),path=require('path')
const ROOT='C:\\Users\\franc\\AppData\\Local\\Programs\\DeepSeek Harness\\resources\\app.asar\\dsh\\node_modules'
const yaml=require(path.join(ROOT,'js-yaml'))
const d=yaml.load(fs.readFileSync('C:\\Users\\franc\\.dsh\\profiles\\desktop\\cordis.patch.yml','utf8'))
console.log('OK entries='+d.length)
'@ | Set-Content $f -Encoding utf8
$env:ELECTRON_RUN_AS_NODE=1; & "$env:LOCALAPPDATA\Programs\DeepSeek Harness\DeepSeek Harness.exe" $f
```

- `cordis.patch.yml` 的 **`config:` 是热生效的**（`dsh-hmr` 监听），不用重启。
- 但**改 `hmr.root` / `hmr.base` 要重启一次**（那是启动期配置：hmr 插件 apply 时建 watcher）。
- 顶层是 YAML 数组，每项 `- id: <entry id>` + `name:` + `config:`。
  只写 `config:` 覆盖不会丢原有字段，但**新增字段要自己写全**。

### 3.1 这个文件会被程序改写，别假定它只属于你（2026-11-30 实测）

本机现状：profile 层 `cordis.patch.yml` 只剩 **8 条**，而 11-29 的备份里有 **25 条**。
丢掉的是 `hmr`、`terminal-controller`、`tool-pwsh`、`better-sidebar`、`web-search-free`、
`ui-theme`、`agent-preset-registry`、`dsh-connect-qoder`、`pixel-studio`、`xmanrui-dsh-im` 等 17 条。

- **谁改的**：`settings.mutate("<id>", ...)` —— 插件通过设置面板写配置时，DSH 会把整份 patch 重新序列化落盘。
  `dsh-free-search` 的 `lib/restore.js` 注释直接写了这事（它专门做了一个「清理自己写进去的残留 provider id」的恢复器）。
  所以**不是某一次手滑，是这类程序性重写会按当前内存里的树重新生成文件**。
- **怎么发现的**：`hmr` 明明在 AGENTS 里写着已配，但改宿主半源码不热重载；
  查 `cordis.patch.yml` 里 `dsh-hmr` 命中数 = **0**。
- **判断当前有没有 hmr**：
  ```powershell
  ((Get-Content $env:USERPROFILE\.dsh\profiles\desktop\cordis.patch.yml -Raw) | Select-String 'dsh-hmr').Matches.Count
  ```
  得 0 就说明 profile 层没写；**但 bundle 层 `dsh-base` 自带一条**（`- id: hmr`，`config.root: []`），
  所以插件本身仍在，只是**没监听任何源码目录**。
- **要热重载自研插件就手动补回去**（`- id: hmr` + `name: "@deepseek-ai/dsh-hmr"` + `config.base/root`），
  补完**必须完全退出重开 App**。
- **教训**：在设置面板里改任何插件配置前，先备份 `cordis.patch.yml`；
  改完对比一下 `^- id: ` 的条数，少了就是被重写了。

---

## 4. 读 `app.asar` 的正确姿势

`read` 工具**打不开 asar 内部文件**（`E_NOT_FOUND`）。用 Electron 的 Node 模式：

```powershell
$env:ELECTRON_RUN_AS_NODE=1
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\DeepSeek Harness.exe" script.cjs
```

脚本里 `fs.readFileSync(asarPath + '/dsh/...')` 可直接读。
**注意**：asar 里能 `readFileSync`，但 `require()` 未声明的包会失败——要 `require(绝对路径)`。

写这类一次性调查脚本，**用完立刻删**（`Remove-Item`），不要留在仓库里
（历史教训：`.kbprobe.py` / `.tagprobe.py` 被误提交进 Git）。

---

## 5. 排查「某个插件有没有启用」的正确顺序

1. 先看 **bundle 层**：`app.asar/dsh/node_modules/@deepseek-ai/dsh-base/cordis.patch.yml`
2. 再看 **profile 层**：`~/.dsh/profiles/<profile>/cordis.patch.yml`
3. 最后看 `package.json` 的 `dsh.profile.bundles`

**只在 profile patch 里搜不到 ≠ 没启用。** 本机 `llm-retry` 就是这种情况。

---

## 6. 编辑大文件时降低 JSON 写坏的概率
VYB
`edit` 的 `replace_with` 越长、嵌套引号/换行越多，越容易漏冒号。做法：
- **长改动拆成多次小编辑**，每次改一小段（DeepSeek 官方 issue #1256：V3/V4 长嵌套 JSON 5 层开始不稳、9 层几乎必错）
- 一次 `edit` 里放多个 `edits` 项（原子提交，任一失败全回滚）
- 改完立刻 `node --check` / 编译验证，不要攒到最后
- 报 `E_STALE_ANCHOR` 就重新 `read` 拿新锚点，不要凭记忆重试

### 源头干预：per-preset `edit.md`（2026-11-30 已落地）

`dsh-better-edit` 支持按 agent preset 覆盖 `tool:edit` 的系统提示段：
- 路径：`~/.dsh/plugins/dsh-better-edit/<preset>/edit.md`（standard/ptc/minimal/cordis 四个都改了）
- 机制：`lib/guidance/resolve.js:60-66` 按 preset 找文件，`lib/index.js:242-255` 注册成 system-prompt section
- **文件在 agent 创建时读一次 → 只对新会话生效；用户编辑过的文件插件升级不会覆盖**（`materialize.js` README 明示）
- 已加的 5 行：CRITICAL JSON 标点自检（每个 key 后必须有冒号、值必须双引号、禁止 `{"anchor_from "lJL"` 这种形状）
- 备份：各 `edit.md.bak-20261130`

**调研结论（别再重复查）**：没有 DSH 配置能开 structured output / strict tool schema。
pi-ai 1.3.0 虽有 `constrainedSampling`（`dist/api/constrained-sampling.js`），但 DSH 的
`ToolSchema`（`dsh-llm/src/types.ts:517-528`）没有该字段、`piTool()`（`dsh-llm-pi-ai/lib/index.js:1278-1284`）不拷贝，
全树 0 命中。DeepSeek 官方 issue #1069 还显示 strict:true 本身就会产出漏引号错误，
所以「开 strict 根治」这条路不通。skill 只能靠模型主动加载，不能自动教 edit 参数。
第三方 `dsh-plugin-jina-json-repair` 可从结果侧兜底但兼容性未验证（可能错修），暂不装。
---

## 7. 搜「重复文案键」（locale 对象不报错，很容易藏着）

`client.js` 的 `zh` / `en` 对象里同一个键写两次时，**JS 不报错，后者默默覆盖前者**。
功能看着正常，但改文案时可能改到被覆盖的那条，以为没生效。

检查指令（PowerShell，注意 `$k + ':'` 拼接，直接写 `$k:` 会解析失败）：

```powershell
$content = Get-Content dsh-getbrain\client.js -Raw
foreach ($k in @('键名1','键名2')) {
  $pat = '(?m)^\s+' + $k + ':'
  "$k = " + ([regex]::Matches($content, $pat)).Count
}
```

正常值：`zh` 与 `en` **各 1 次**。看到 3、4 就是重复插入。
结构体检的「`zh` / `en` 键集相等」只比**集合**，比不出同侧重复，所以必须单独查。
