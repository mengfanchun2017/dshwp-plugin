# dshplugin.aiagt.dev · 静态介绍页

一组纯静态文件（无构建步骤、无外部字体 / 图片 / JS / CSS 请求、无后端 / 数据库），介绍 `mengfanchun2017/dshwp-plugin` 里的 6 个插件、安装方式（官方插件命令 / 添加插件 / 插件市场）与已知边界。

## 目录

```
site/
├─ index.html        # 单页：Hero → 快速跳转 → 六个插件 → 安装 → 插件市场 → 安全边界 → FAQ → footer
├─ assets/style.css  # 全部样式（响应式，无外部资源）
├─ assets/main.js    # 复制按钮（含失败时明确选中文本）、分类筛选、移动端导航、滚动显现
├─ favicon.svg
├─ _headers          # Cloudflare Workers 静态资源响应头（CSP 只允许 self，无 inline 样式/脚本）
├─ .assetsignore     # 不上传 README
├─ robots.txt
└─ sitemap.xml
```

## 本地验证

```powershell
$node = "$env:USERPROFILE\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
& $node --test "C:\dsh\dw-plugin\tools\site-check.mjs"
```

`tools/site-check.mjs` 检查：HTML 中 6 个插件的 id / 版本号 / 安装地址 / 市场搜索关键词与各插件 package.json 一致；锚点（`href="#..."`、`data-copy="#..."`）不指向不存在的 id；没有 inline style / onclick 等事件属性（符合 CSP）；引用的本地资源存在；`_headers`、`wrangler.toml` 的关键字段正确。

## 部署（与 dentalsys 同一条路线）

- 仓库根 `wrangler.toml`：Worker 名 `dshplugin-site`，`[assets] directory = "./site"`，自定义域 `dshplugin.aiagt.dev`（custom_domain route，`workers_dev = false`，`preview_urls = false`）。
- **Cloudflare Workers Builds 原生 Git 集成**：push `master` 且改动 `site/*`、`wrangler.toml` 或 `tools/site-check.mjs` 时，Cloudflare 自己运行 `node --test tools/site-check.mjs`，再 `npx --yes wrangler@4.176.0 deploy`（root `/`，previews 关）。`.github/workflows/deploy-site.yml` 已于 2026-12-24 删除；不再使用 GitHub Actions / 仓库 Secrets。
- **GitHub App 注意**：`dshwp-plugin` 虽然公开，但只有把该仓库加入 `Cloudflare Workers and Pages` App 的 Repository access，GitHub 才会把 push 事件发给 Cloudflare；仅靠 public 读权限可手动构建，但 push 不会自动触发。2026-12-24 已加入。
- 首次部署（2026-12-24）：GitHub Actions run [`51513210485`](https://github.com/mengfanchun2017/dshwp-plugin/actions/runs/51513210485) 的 1 个 job 全部成功（Site content checks + `wrangler deploy`）；Worker `dshplugin-site` 已创建，Version `bcf841e3-949d-4625-b260-5884ee585c3f` / Deployment `e1d1782e-7130-47b9-b6af-277be08dd5ff`；`wrangler.toml` 的 custom_domain route 自动完成绑定：Worker Domain `dd39465b8f88752cac363a2f0d7644564bf25147`（hostname `dshplugin.aiagt.dev`，证书 `c135374d-0fb9-442f-b03f-efe729bbba0b`）。实测 `https://dshplugin.aiagt.dev/` 返回 HTTP 200，CSP 响应头生效；`/assets/style.css`、`/assets/main.js`、`/favicon.svg`、`/robots.txt`、`/sitemap.xml` 均 200；`/README.md` 404；线上 `index.html` 与本地文件 SHA-256 一致（`ADDC450E…`）。
- 不需要新增 D1 / KV / R2；不收集访问数据；不引用第三方分析。

## 内容

- 6 个插件的显示名 / 版本 / 功能 / 边界全部来自 2026-12-24 的仓库与各插件 README / package.json / list.json。
- 收录状态：已向 awesome-dsh-plugin 提交收录 PR（`#25973`、`#26046`、`#26047`）；页面文案写的是「正在逐批提交收录，合并后通常一天内可搜到；暂未搜到可先按 GitHub 地址安装」，不把未合并状态写成已上架。
- 站点是插件作者的介绍页，不是 DeepSeek 官方页面；插件市场是社区目录，不是官方商店——页面在 Hero / 安全边界 / footer 都写明了。
