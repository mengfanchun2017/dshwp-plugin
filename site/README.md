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

`tools/site-check.mjs` 检查：HTML 中 6 个插件的 id / 版本号 / 安装地址 / 市场搜索关键词与各插件 package.json 一致；锚点（`href="#..."`、`data-copy="#..."`）不指向不存在的 id；没有 inline style / onclick 等事件属性（符合 CSP）；引用的本地资源存在；`_headers`、`wrangler.toml`、部署 workflow 的关键字段正确。

## 部署（与 dentalsys 同一条路线）

- 仓库根 `wrangler.toml`：Worker 名 `dshplugin-site`，`[assets] directory = "./site"`，自定义域 `dshplugin.aiagt.dev`（custom_domain route，`workers_dev = false`，`preview_urls = false`）。
- `.github/workflows/deploy-site.yml`：push `master` 且改动 `site/**`、`wrangler.toml` 或该工作流时，GitHub Actions 自动运行；也支持 `workflow_dispatch`。先跑 `node --test tools/site-check.mjs`，再 `npx --yes wrangler@4.176.0 deploy`。
- 仓库 Secrets（本仓库 `mengfanchun2017/dshwp-plugin`）：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID` 已配置（2026-12-24）；不启用 Cloudflare Workers Builds 的原生 Git 集成，避免两路重复部署。
- 首次部署后，如自定义域未自动绑定，用 Cloudflare API `PUT /accounts/{account}/workers/domains` 将 `dshplugin.aiagt.dev` 绑到 Worker `dshplugin-site`（zone `aiagt.dev`，account `5192160baada0e4c17bd481e83f09d52`）。
- 不需要新增 D1 / KV / R2；不收集访问数据；不引用第三方分析。

## 内容

- 6 个插件的显示名 / 版本 / 功能 / 边界全部来自 2026-12-24 的仓库与各插件 README / package.json / list.json。
- 收录状态：已向 awesome-dsh-plugin 提交收录 PR（`#25973`、`#26046`、`#26047`）；页面文案写的是「正在逐批提交收录，合并后通常一天内可搜到；暂未搜到可先按 GitHub 地址安装」，不把未合并状态写成已上架。
- 站点是插件作者的介绍页，不是 DeepSeek 官方页面；插件市场是社区目录，不是官方商店——页面在 Hero / 安全边界 / footer 都写明了。