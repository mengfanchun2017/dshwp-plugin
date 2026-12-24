# dsh.aiagt.dev · DeepSeek Harness 新手起步文档

给第一次用 DeepSeek Harness 的人看的单页静态文档：从官网装桌面端 → 装 `dshmarket` 插件市场 → 装 `dsh-connect-workbuddy` 接入 WorkBuddy 模型 → 用 WorkBuddy 免费额度先试 → 发第一条消息 → 排错。另有一个专门的「先免费试用」章节，说明 WorkBuddy 免费积分、本人多手机号多账号、账号池、官方规则红线与非官方接口风险。

页面：**https://dsh.aiagt.dev/**（2026-12-24 首版；快照日期写死在页脚）。

> 这是第三方新手文档，不是 DeepSeek、腾讯或 WorkBuddy 的官方页面。插件和 WorkBuddy 都是第三方/非官方接口；涉及账号与费用的文案不要删掉风险提示或改成承诺性措辞。

## 文件

| 文件 | 说明 |
|---|---|
| `public/index.html` | 单页：Hero + 进度卡 → 三个概念 → 装 DSH → 装 dshmarket → 装 WorkBuddy → 免费试用 → 第一条消息 → 排错 → 来源 → 页脚 |
| `public/assets/style.css` | 全部样式；独立视觉（蓝色 + 暖黄的「小白路线」），响应式；无外部资源 |
| `public/assets/main.js` | 复制按钮（失败时明确选中文本）、移动端导航、右侧导航高亮、三步进度（localStorage `dsh-getting-started-v1`） |
| `public/favicon.svg` / `robots.txt` / `sitemap.xml` / `_headers` | 站点图标、爬虫、canonical sitemap、Cloudflare 静态响应头（CSP 只允许 self） |
| `tools/dsh-site-check.mjs` | 9 条 Node 静态检查：内容/事实/链接/锚点/复制目标/CSP/wrangler 配置/workflow/安全表述 |
| Cloudflare Workers Builds | 2026-12-24 起由原生 Git 集成监听 `master` 的 `dsh-site/*` / `wrangler.dsh-site.toml` / `tools/dsh-site-check.mjs` → 测试 → `wrangler deploy`；配置在 Cloudflare 侧，无需仓库内 workflow |
| `wrangler.dsh-site.toml`（仓库根） | 独立 Worker `dsh-site`，custom domain `dsh.aiagt.dev`，`[assets] directory = "./dsh-site/public"` |

另一张站（插件合集）是 `site/` + `wrangler.toml`，两者互不覆盖、独立部署（同样由 Cloudflare Workers Builds 原生 Git 集成负责）。

## 本地检查与预览

```powershell
$node = "$env:USERPROFILE\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
& $node --test "C:\dsh\dw-plugin\tools\dsh-site-check.mjs"
Start-Process "C:\dsh\dw-plugin\dsh-site\public\index.html"   # 直接浏览器打开
# 需要 Cloudflare 本地预览时（在仓库根）：
# npx wrangler@4.176.0 dev --config wrangler.dsh-site.toml
```

浏览器侧视觉检查：用 Edge headless 截过 1440×2300 和 1440×7200 的整页图，检查过布局（没有把截图放进仓库）。

## 部署（2026-12-24）

- 路线与 dentalsys / dshplugin 相同：push `master` → **Cloudflare Workers Builds 原生 Git 集成** → `node --test tools/dsh-site-check.mjs` → `npx --yes wrangler@4.176.0 deploy --config wrangler.dsh-site.toml`（root `/`，previews 关）。
- `wrangler.dsh-site.toml`：`name = "dsh-site"`、`compatibility_date = "2026-12-24"`、`workers_dev = false`、`preview_urls = false`、route `dsh.aiagt.dev`（`custom_domain = true`）、assets `./dsh-site/public`。
- 不使用仓库 Secrets；Workers Builds 使用 Cloudflare 账号 build token（由 Cloudflare 侧保存）。
- **GitHub App 注意**：`dshwp-plugin` 需在 `Cloudflare Workers and Pages` App 的 Repository access 中，GitHub 才会把 push 事件发给 Cloudflare；2026-12-24 已加入。
- GitHub Actions 的 `deploy-dsh-site.yml` / `deploy-site.yml` 已于 2026-12-24 删除；不要再启用 Actions 部署，避免与 Workers Builds 双路部署。
- push 后验证：Cloudflare Workers Builds 最新 build 是否 `push` 触发并 success；Cloudflare `workers/scripts` 是否出现 `dsh-site`，`workers/domains` 是否出现 `dsh.aiagt.dev`；线上 HTTP 200 / CSP / 资源 200 / `/README.md` 404（README 不在 public 里，不需要 `.assetsignore`）。
- 部署记录（2026-12-24，首版上线后填写在根 README 的「第二个介绍页」段）。

## 内容事实来源（2026-12-24 核对）

- **DSH**：官网 `https://www.deepseek.com/harness/` → 下载页 `https://www.deepseek.com/download/`；HEAD 请求实际返回文件名 `deepseek-harness-0.3.0-rc.5-win-x64.exe`（312,752,944 B）与 `deepseek-harness-0.3.0-rc.5-mac-arm64.dmg`（287,671,719 B）。桌面端内置 runtime（不需要系统 Node.js/pnpm）与「稍后配置」（不保存密钥、下次再问）来自官方 `apps/desktop/README.zh.md`；源码仓库 master 已是 `0.4.0-alpha.1`，所以页面写死「本页按 0.3.0-rc.5 写，0.4 开发线别混用」。
- **dshmarket**：本机安装版本 1.88.8；入口与说明来自其 README（应用里「插件 → 添加插件」输入 `dshmarket`；插件页「已安装」旁「插件市场」页签；dsh web 用 `dsh plugin --profile web add dshmarket`）。它是社区市场，不是官方商店，说法来自 dshmarket 自身 README。
- **dsh-connect-workbuddy**：本机安装版本 5.43.1；来源 `https://github.com/dingminhua/dsh-connect-workbuddy`。支持的 DSH 范围 `>=0.1.7-rc.1 <0.4.0-0`、设置入口 `设置 → WorkBuddy`、国内/国际两区、复用桌面登录 / 扫码登录 / 网页登录、账号池、错误码、非官方接口风险、`07-安装.md` 的排错（包括 11128 和 `ERR_PNPM_IGNORED_BUILDS`）均来自插件 README 与其 GitHub 文档。
- **WorkBuddy 免费额度**：官方文档 `https://www.workbuddy.ai/docs/zh/workbuddy/credits`（新用户首次登录 250 积分 / 14 天；Free 每月 100 积分；Free 开通付费后不再另行发放）、`https://www.workbuddy.ai/docs/zh/workbuddy/pricing`（Free 套餐基础积分 100/月；Free 仅部分模型，不能使用 GPT/Gemini/Grok 系列）与 `https://www.workbuddy.ai/docs/zh/workbuddy/check-in-credits`（国际站个人版、Free 每日 25 积分、累计 3/7/14 天额外奖励、当月有效；活动规则列出的违规项：脚本/外挂/插件/模拟器/接口调用/批量注册刷取，虚假/非本人/恶意创建或控制多个账号）。**页面明确写了：金额、地区、资格、活动随时调整，以客户端/官方页面当下为准，不承诺无限免费。**
- **多手机号多账号**：一个手机号对应一个 WorkBuddy 账号是 WorkBuddy 的账号机制；插件账号池成员需手动勾选 + 保存 + 开启「启用账号池」、排序（可用优先/快过期先花/积分高/凭据新）、哪些错误会换号（429/402/401/502；400 不换、流中断不重试）来自插件 `06-账号池.md` / `02-功能特性.md`。页面同时明确提示平台禁止批量注册/刷奖励；**签到、福利建议只在官方客户端手动完成，不要开插件的批量签到/自动签到**，这是为了账号安全的保守建议。
- **来源链接**：页面底部「原文与官方链接」列了官网、GitHub、官方文档、WorkBuddy 积分/签到规则、插件 README/安装/免责声明、姊妹站。

## 改内容时

1. 版本/价格/入口/活动说法变了：先核对上面来源；更新 `public/index.html` 对应句子；更新 `tools/dsh-site-check.mjs` 的断言（如 `0.3.0-rc.5`、`5.43.1`、`1.88.8`、250/100/+25）；把页脚与本 README 的「核对日期」改成新日期，不要保留旧日期。
2. 不要删掉「免费试用的四条边界」、非官方接口声明、社区市场非官方商店声明；不要新增「无限免费/永久免费/保证不封号」等承诺。测试专门拦这类词（`tools/dsh-site-check.mjs` 的 `absolute/unsafe promise` 检查）。
3. 如果 WorkBuddy 官方规则发生实质变化（例如活动只限某些地区），页面要同步改，不能只留旧快照。
4. 改完跑 `node --test tools/dsh-site-check.mjs` 和 `node --test tools/site-check.mjs`（两张站都检查），再 `git add` + commit + push，等两条 workflow（只有受影响的会触发）成功，最后线上 `Invoke-WebRequest https://dsh.aiagt.dev/` 与 `https://dshplugin.aiagt.dev/` 验证。
