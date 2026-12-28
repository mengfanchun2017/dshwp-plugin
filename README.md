# dshplug · 自研 DSH 插件仓库

一个 Git 仓库，**根目录直接放插件目录**（没有多余的 `plugins/` 层）。
`list.json` 是注册表：新增插件加一条即可。每台机器可以只装自己需要的那几个。

## 插件一览（2026-12-28）

当前 **8 个 active 插件**（另有一个已归档的 dsh-pixel 在 archive/）：

| 插件（界面显示名） | 版本 | 做什么 | 备注 |
|---|---|---|---|
| `dsh-synchub`（Msynchub） | 0.29.0 | 工作区 Git 仓库自动提交/推送 + DSH 状态手动备份；不替代官方工作区 | 同步中心；官方管工作区/会话，Msynchub 只管仓库同步与备份 |
| `dsh-getbrain`（Mgetbrain） | 2.24.2 | 得到大脑（原 Get 笔记）批量整理：只读下载、分类、FTS5 检索、计划/干跑/确认写 | 数据目录 `data-getbrain` |
| `dsh-gitok`（Mgitok） | 0.4.7 | Git 认证一站式：检查/登录/验证/撤销；WSL 借用 Windows GCM，不落明文 | 设置面板；官方不管 Git 凭据，由它补这一层 |
| `dsh-larkcli`（Mlarkcli） | 0.2.7 | 飞书/Lark 原生驱动：lark-cli 安装升级、多账户、权限、读文档、15 个工具 | Windows only |
| `dsh-schedule`（Mschedule） | 0.2.4 | 输入框选时间，点发送只排期；到点把原文作为普通用户消息送入当前对话 | 快捷项：1 分钟/10 分钟/今天 12:01/今天 18:01；过期会主动提示并保留草稿 |
| `dsh-mailhub`（Mmailhub） | 0.1.1 | 多邮箱本地收发：任意 IMAP/SMTP 预设+自定义、多账号、Windows 凭据管理器、设置统计面板 | Windows + Python 3；前身 dsh-mail163 |
| `dsh-office`（Moffice） | 0.2.0 | 办公交付物一站式：一份 Markdown → 本地 `.md/.html/.docx/.pptx`（`office_build`）→ 线上飞书 Slides / 云文档 / 云盘 / 妙搭 HTML（`office_publish`）；含 SML 构建与 lint、7 主题 + 3 档字号、PPTX 质检与兼容字体归一、图片加工、lark-cli/OfficeCLI 桥；随插件注册 `dsh-office` 技能；产物默认 `C:\vibefiles` | 无面板，10 个工具 |

## 别人怎么安装（公开仓库 / 插件市场）

**本仓库是 monorepo，每个插件是根目录下的子目录**；GitHub 安装地址必须带 `#path:/<插件目录>`，只填仓库根会报「没有声明组合包」。

| 插件 | DSH「插件 → 添加插件」填 / CLI spec | 插件市场搜索 |
|---|---|---|
| dsh-synchub | `github:mengfanchun2017/dshwp-plugin#path:/dsh-synchub` | Msynchub / 同步中心 |
| dsh-getbrain | `github:mengfanchun2017/dshwp-plugin#path:/dsh-getbrain` | Mgetbrain / 得到大脑 |
| dsh-gitok | `github:mengfanchun2017/dshwp-plugin#path:/dsh-gitok` | Mgitok / Git 认证 |
| dsh-larkcli | `github:mengfanchun2017/dshwp-plugin#path:/dsh-larkcli` | Mlarkcli / 飞书 |
| dsh-schedule | `github:mengfanchun2017/dshwp-plugin#path:/dsh-schedule` | Mschedule / 定时发送 |
| dsh-mailhub | `github:mengfanchun2017/dshwp-plugin#path:/dsh-mailhub` | Mmailhub / 多邮箱本地收发 |
| dsh-office | `github:mengfanchun2017/dshwp-plugin#path:/dsh-office` | Moffice / 办公交付物（PPT/DOC/MD/HTML，本地+线上） |

- **界面**：DSH 的「插件 → 添加插件」填上面的 spec → 安装 → **完全退出 DSH 再打开一次**（首次新增 bundle）。
- **命令行（dsh web / 非桌面 profile）**：`dsh plugin --profile web add 'github:mengfanchun2017/dshwp-plugin#path:/dsh-schedule'`。桌面 profile 的插件由应用自己的插件管理器管，不要用 `--profile web` 的命令指望出现在桌面端。
- **插件市场（dshmarket）**：先装 `dshmarket`（插件 → 添加插件 → 输入 `dshmarket` → 安装 → 启用）。市场目录来自社区精选列表 **awesome-dsh-plugin**——本仓库插件的收录 PR #25973 / #26046 / #26047 已全部合并，**dshmarket 里能直接搜到**；描述更新来自上游 `data/plugins/` 条目的 PR。打开 **插件 → 插件市场 / 发现**，搜索上表的关键词（界面语言中文时显示名/中文描述也能搜），点卡片安装。dsh 0.2.1 起在「插件」页的「插件市场」页签；更早版本在「设置 → 插件市场」。
- **收录前提**：仓库公开、有 `dsh-plugin` topic、子目录 package.json 声明 `dsh.bundle.patch`；本仓库均满足。提交的条目文件副本在 [registry/](<registry/README.md>)（见该目录 README）。
- 装好后权限/依赖：dsh-larkcli 需要下载官方 lark-cli.exe（插件自带安装）；dsh-mailhub 需要 Windows + python（带 tkinter）；其余主要为纯 JS。DSH 版本要求见各插件 `engines.dsh`。

## 官网 / 插件介绍页：dshplugin.aiagt.dev

- 页面：`https://dshplugin.aiagt.dev/`（Cloudflare Workers Static Assets；纯静态，无外部字体/脚本/图片请求，无后端）。
- 源文件：`site/index.html`、`site/assets/style.css`、`site/assets/main.js`、`site/_headers`、`site/robots.txt`、`site/sitemap.xml`、`site/favicon.svg`；说明见 [site/README.md](<site/README.md>)。
- 部署配置：根 `wrangler.toml`（Worker `dshplugin-site`，`[assets] directory = "./site"`，自定义域 `dshplugin.aiagt.dev`，`workers_dev = false`、`preview_urls = false`）。
- 自动部署：**Cloudflare Workers Builds 原生 Git 集成**监听 `master`；改动 `site/*` / `wrangler.toml` / `tools/site-check.mjs` 时 Cloudflare 自己跑 `node --test tools/site-check.mjs` → `npx --yes wrangler@4.176.0 deploy`（root `/`，previews 关）。2026-12-24 从 GitHub Actions 切到原生 Git 集成；`.github/workflows/deploy-site.yml` 已删除，不再使用 GitHub Actions / GitHub Secrets。
- Cloudflare 账号 `5192160baada0e4c17bd481e83f09d52`，zone `aiagt.dev`（`d8959d77d460358a9851a8cc812496d3`）；Workers Builds 使用账号 build token（`dentalsys-site build token`，与 dentalsys 共用），由 Cloudflare 侧保存。
- `site/` 内容：6 个插件的介绍 + 三种安装方式（应用内「添加插件」/ 官方插件命令 `dsh plugin --profile web add` + 插件市场搜索步骤）+ 已知边界。页面版本号与各插件 `package.json` 由 `tools/site-check.mjs` 对齐检查；改插件版本/安装地址/关键词要同批改页面。
- 本地预览与检查：`Start-Process site\index.html`（直接浏览器打开）或 `npx wrangler@4.176.0 dev`；检查命令 `node --test tools/site-check.mjs`。站点页面是 2026-12-28 的静态内容；版本号与各插件 package.json 对齐（含 Msynchub 0.29.0 / Mgitok 0.4.7 的分工说明）。
- 上线验证（2026-12-24）：push `f1f06d9` 触发 [run 51513210485](https://github.com/mengfanchun2017/dshwp-plugin/actions/runs/51513210485) 成功；Worker `dshplugin-site` Version `bcf841e3-949d-4625-b260-5884ee585c3f`，Deployment `e1d1782e-7130-47b9-b6af-277be08dd5ff`；Worker Domain `dshplugin.aiagt.dev`（id `dd39465b8f88752cac363a2f0d7644564bf25147`）已启用；线上 HTTP 200、CSP 响应头生效、`/README.md` 404、线上首页与本地 SHA-256 一致。

## 第二个介绍页：dsh.aiagt.dev（新手起步文档）

- 页面：**https://dsh.aiagt.dev/**，给第一次用 DSH 的人看的初始文档；和上面的插件合集站独立，单独部署为 Worker `dsh-site`。仍是纯静态、无外部资源、CSP self-only。
- 内容主线：**装 DSH 桌面端（官网当前 0.3.0-rc.5）→ 装 dshmarket（`插件 → 添加插件` 输入 `dshmarket`）→ 装 dsh-connect-workbuddy（dshmarket 搜 `WorkBuddy`/`dsh-connect-workbuddy`，或直接输入包名；当前 5.43.1）→ 设置 → WorkBuddy 登录/刷新模型 → 发第一条消息 → 排错**。每一步都带「点哪里」和真实下载/文档链接。
- 免费试用章节：写清 WorkBuddy 免费积分（官方 2026-12-24 文档：新用户 250 积分/14 天；Free 100/月；国际站个人版签到 Free +25/天）、一个手机号=一个 WorkBuddy 账号、用**本人真实、合法的多个手机号**各自注册后，在插件的 `设置 → WorkBuddy` 里**逐个用扫码/网页登录**（不建议靠切换 WorkBuddy 桌面端账号，切换会吊销复制给插件的会话）、勾选进账号池 → 保存 → 开启「启用账号池」。
- 风险边界（页面专门红框）：不是无限免费；WorkBuddy 官方规则禁止用插件/脚本/接口/批量注册/虚假或非本人账号刷签到或奖励，不要用插件的批量签到/自动签到，只在官方客户端手动签到；dsh-connect-workbuddy 是非官方接口，可能失效/限流/封号；多手机号只是账号独立的自然结果，不鼓励多注册。
- 源文件：`dsh-site/public/{index.html,assets/style.css,assets/main.js,favicon.svg,_headers,robots.txt,sitemap.xml}`；说明与事实来源见 [dsh-site/README.md](<dsh-site/README.md>)。
- 部署：`wrangler.dsh-site.toml`（`name = "dsh-site"`、`[assets] directory = "./dsh-site/public"`、`dsh.aiagt.dev` custom domain）+ **Cloudflare Workers Builds 原生 Git 集成**（push `master` 改 `dsh-site/*` / `wrangler.dsh-site.toml` / `tools/dsh-site-check.mjs` 时 Cloudflare 自动跑 `node --test tools/dsh-site-check.mjs` → `npx --yes wrangler@4.176.0 deploy --config wrangler.dsh-site.toml`，root `/`，previews 关）。GitHub Actions 工作流已删除，不再使用 GitHub Secrets。
- 测试与日期：`tools/dsh-site-check.mjs` 9 条静态检查（站点结构、事实/链接、锚点/复制目标、SVG symbol、CSP、wrangler/workflow、无承诺性表述）；事实快照日期 2026-12-24（写在页脚/README）。改 WorkBuddy 规则、插件版本或官网下载文件时，同批改页面、测试断言、README 日期。**这个站不代替官方文档**；页面底部列了所有官方/插件/社区原始链接。
- 上线验证（2026-12-24）：push `5cb8e8e` 同时触发两条 workflow 且都 success —— [_run 51523342563_](https://github.com/mengfanchun2017/dshwp-plugin/actions/runs/51523342563)（Deploy dsh.aiagt.dev：Site content checks + `wrangler deploy --config wrangler.dsh-site.toml`）与 [_run 51523342403_](https://github.com/mengfanchun2017/dshwp-plugin/actions/runs/51523342403)（dshplugin-site 重新部署，带上 dsh-schedule 0.2.2）。Cloudflare：Worker `dsh-site` Version `f358f20b-25ea-49f5-9a08-9614c7a01a9a` / Deployment `eaf53996-e34c-4e4b-a8fb-40410e689dce`；Worker Domain `dsh.aiagt.dev`（id `ff37d9c8b335c2499853e0beb0df33f7b07585a8`）已启用。实测 `https://dsh.aiagt.dev/` HTTP 200、CSP 生效、首页/`assets/style.css`/`assets/main.js`/`favicon.svg`/`robots.txt`/`sitemap.xml` 均 200、`/README.md` 404；线上首页与本地 `dsh-site/public/index.html` 字节一致（43121 字符，SHA-256 `C:\Users\franc\AppData\Local\Temp\placeholder`）。`dshplugin.aiagt.dev` 同步已更新到 dsh-schedule v0.2.2，旧「（测试用）」文案不再出现；线上首页与本地一致（SHA-256 `1CFD4B882F57F8474DF3E24D34F1568B601C0E60205BB7F0EF46FE0D84882F62`）。

## 现在有几个仓库

**两个**，不是三个。0.3 起会话与配置合并到同一个同步引擎下，但**仍分两个 Git 仓库**：

| 仓库 | 内容 | 谁写 | 谁读 |
|---|---|---|---|
| **`dshplug`**（本仓库） | 自研插件**源码** | 你显式跑 `plugpush.ps1` | 另一台 `git pull` |
| `dsh-sessions` | 会话日志、工作区登记表、附件 | `dsh-synchub` 自动推 | 另一台自动拉 |
| `dsh-config` | 技能文件、DSH 配置层（不含密钥） | `dsh-synchub` 自动推 | 另一台自动拉 |

> 之前的 `dsh-config` / `dsh-sessions` 由 `dsh-config-manager` 和 `chatsync` 分别写。
> **0.3 起这两个插件都被 `dsh-synchub` 取代**（`chatsync` 已废弃）。
> `dsh-synchub` **不**同步插件——插件由 `dsh-market` 管。

工作区源码（`3d-forge` 等）归各自项目仓，不进这些。
**可再生成的 3D 产物 / 密钥都不进任何仓库。**

## 目录约定（扁平）

### 代码在仓库里，数据永远在仓库外

**本仓库（`C:\dsh\dshplug`）只放代码。** 插件的运行数据（笔记镜像、下载、快照、日志、
计划与执行结果）全部落在**仓库同级**的 `C:\dsh\data-<短名>\`，不进 Git、不进插件包、不进同步。

```
C:\dsh\
├─ dshplug\            ← 本仓库（Git）：只放代码 + 文档
└─ data-getbrain\      ← dsh-getbrain 的技能数据（自动创建，永不入库）
    ├─ current\        笔记 Markdown 镜像
    └─ downloads\ snapshots\ logs\ state\ intermediate\
```

- 命名约定：**`C:\dsh\data-<技能短名>`** 是本机所有技能的默认数据位，**首次运行自动创建**（幂等）。
- 默认值由**代码推导**（插件目录 → 工作区根 → 再上一级 + `data-<短名>`），**不写死绝对路径** ——
  换机器、换克隆目录都自动适配。
- 想换位置：在插件设置里把 `dataDir` 填绝对路径（相对路径则相对工作区根）。
- 为什么不在仓库里：旧版 `dsh-getbrain` 默认落在 `C:\dsh\dshplug\getbraindata`，既脏 `git status`
  又容易被打包带走，最后只能靠 `cordis.patch.yml` 写死绝对路径 `C:\dsh\getbraindata` 硬拽出来。
  2026-11-12 已彻底改为「仓库外同级目录」（见 `dsh-getbrain/README.md` 第 0 节）。

```
C:\dsh\dshplug\
├─ list.json          ← 插件注册表（新增插件就改这里）
├─ install.ps1        ← 按 list.json 装全部 / -Only 装单个 / -List / -Check
├─ plugpush.ps1       ← 显式「提交 + 推送」指定插件
├─ .gitignore
├─ README.md
├─ dsh-synchub\       ← 插件 1：同步中心（同步引擎）
│  ├─ package.json    # 必须有 dsh.bundle.patch + dsh.client
│  ├─ cordis.patch.yml
│  ├─ README.md       # 怎么用：架构、同步面分级、状态机、API
│  ├─ BOOTSTRAP.md    # 怎么做：安装/验证/排错/迁移/命令行（含重启边界表）
│  ├─ ADR.md          # 为什么：ADR-001~017 + 待办全部处理
│  ├─ docs\           # chatsync 剖析 / 会话存储 FAQ / 迁移手册
│  ├─ test\           # synchub + purge + sessionnote + state 四份离线 smoke
│  └─ lib\ {index.js, client.js}
├─ dsh-getbrain\      ← 插件 2：得到大脑（原 Get 笔记）整理
│  ├─ package.json    # name = dsh-getbrain（与目录名一致）
│  ├─ cordis.patch.yml
│  ├─ index.js + client.js + gn.py / gn.ps1
│  └─ SKILL.md        # 整理纪律
├─ dsh-gitok\        ← 插件 4：Git 认证一站式管理（v0.4.6 active）
│  ├─ package.json    # dsh.bundle.patch + dsh.client（有浏览器半）
│  ├─ cordis.patch.yml
│  ├─ lib\index.js    # 9 个 gitok_* 工具 + 5 条 /plugins/gitok/* 路由
│  ├─ lib\client.js   # 设置里的「Mgitok」面板（只管设置，不进侧边栏）
│  ├─ README.md       # 现在怎么用（面板/工具/认证方式对比）
│  ├─ BOOTSTRAP.md    # 怎么做（安装/验证/排错/迁移）
│  ├─ ADR.md          # 为什么（十一章决策 + 反面代价；ADR-011 取消侧栏）
│  └─ docs\ {git-auth-audit-2026-11-12.md, WSL-GIT-AUTH.md, plugin-roadmap.md}
├─ dsh-larkcli\       ← 插件 5：飞书/Lark 原生驱动（v0.2.7 active，Windows only）
│  ├─ package.json    # dsh.bundle.patch + dsh.client（有浏览器半）
│  ├─ cordis.patch.yml
│  ├─ lib\index.js    # 9 个 lark_* 工具 + /plugins/larkcli/* 路由
│  ├─ lib\client.js   # 设置里的「飞书」面板（账户卡片/描述标签/授权）
│  ├─ lib\core.js     # 纯逻辑：账户表、本地匹配、config.json 生成、信封解析
│  ├─ lib\service.js  # 起进程（FD 重定向捕获）、缓存、登录流程
│  ├─ README.md       # 怎么用（9 工具/多账户/面板/降耗）
│  ├─ BOOTSTRAP.md    # 怎么做（安装/验证/排错/换机/升级）
│  ├─ ADR.md          # 为什么（九条决策 + 反面代价）
│  └─ lark-cli-win\   # 官方二进制（不入 git，脚本补）
├─ dsh-mailhub\       ← 插件 7：多邮箱本地收发（v0.1.1 active；界面显示 Mmailhub；前身 dw-base/dsh-mail163）
│  ├─ package.json    # dsh.bundle.patch + dsh.client
│  ├─ cordis.patch.yml
│  ├─ lib\index.js    # 9 个 mailhub_* 工具 + 6 条 /api/dsh-mailhub/* 路由
│  ├─ lib\client.js   # 设置里的 Mmailhub 统计与管理面板
│  ├─ lib\mailhub.py  # Windows 凭据管理器 + IMAP/SMTP + tkinter 录入窗口
│  ├─ providers.json  # 10 个服务商预设+授权说明（163/126/Yeah/QQ/Gmail/Outlook/iCloud/Yahoo/阿里企业邮箱/自定义）
│  ├─ README.md / BOOTSTRAP.md / ADR.md
│  └─ test\           # host 4 + client 5 + Python 11 离线测试
├─ dsh-schedule\      ← 插件 6：定时发送（v0.2.4 active；界面显示 Mschedule；原名 dsh-schedulesend）
│  ├─ package.json    # dsh.bundle.patch + dsh.client；会话输入框工具栏与 dock
│  ├─ cordis.patch.yml
│  ├─ lib\index.js    # 持久队列 + 到点 sessionController.prompt + 同源接口
│  ├─ lib\client.js   # 定时控件、提交拦截、一行排期摘要与面板
│  ├─ README.md       # 怎么用（状态、排期/取消、行为约定）
│  ├─ BOOTSTRAP.md    # 怎么做（安装/验证/排错/数据位置）
│  ├─ ADR.md          # 为什么（五项决策 + 代价 + 被否决方案）
│  └─ test\           # host 8 + client 7 + quick 3 离线烟测
├─ site\             ← dshplugin.aiagt.dev 插件合集静态站
├─ dsh-site\         ← dsh.aiagt.dev 新手起步静态站（public/ 是部署目录）
├─ tools\            ← site-check.mjs / dsh-site-check.mjs 站点检查
├─ wrangler.toml     ← Worker dshplugin-site
├─ wrangler.dsh-site.toml ← Worker dsh-site
├─ .github\workflows\ ← （原 Actions 站点部署工作流已删除；站点改由 Cloudflare Workers Builds 原生 Git 集成部署）
└─ <单位电脑插件 N>\   ← clone 过来直接放根目录
```

### 目录名与包名

**当前自研插件的「目录名 = 包名 = 清单 name」三者一致**（`dsh-synchub` / `dsh-getbrain` / `dsh-gitok` / `dsh-larkcli` / `dsh-schedule` / `dsh-mailhub`），
`plugpush.ps1 <名字>` 与 `install.ps1 -Only <名字>` 直接用清单 `name` 即可。

> 历史：`dsh-getbrain` 早期包名是 `@local/getnote-organize`（Get笔记 时代留下），当时靠 `list.json` 的
> `packageName` 字段桥接。**2026-11-12 已统一为 `dsh-getbrain`**，`packageName` 字段删除；改名后需重跑一次
> `install.ps1` 重建 `link:` Junction。若以后再出现「目录名 ≠ 包名」，可加回 `packageName` 字段
> （`install.ps1 -Check` 会按包名查安装状态，避免误报「未安装」）。

profile 按**包名**声明依赖，所以目录名与包名不一致时必须有桥接字段，否则 `install.ps1`
会用目录名去查、误报「未安装」。改包名会断开现有 `link:` 链接，因此改名后必须重装。

**一个插件目录能被注册，只需两个条件**：
`package.json` 带 `dsh.bundle.patch`；`cordis.patch.yml` 有一行
`- insert: - id: <name>`，`id` 等于宿主半 `export const name`。
`install.ps1 -Check` 会逐个校验，不合格的目录不会误装。

## 两条命令的分工（核心设计）

| 命令 | 做什么 | 什么时候用 |
|---|---|---|
| `install.ps1` | 把 `list.json` 里的插件**注册进本机 DSH profile** | 新机器、新增/删除插件后 |
| `plugpush.ps1` | 把某个插件的**本地改动 commit + push 到远端** | 你明确决定「这个版本可以同步给另一台了」 |

**默认什么都不自动上行。** `plugpush.ps1` 不跑就没有任何 commit、没有任何 push——
这就是你说的「不提交就相当于本地插件」，完全成立，两台机各自本地改、互不干扰。

### 改源码即时生效，不需要任何手动步骤

插件用 **`link:`** 装进 profile（pnpm 建的是目录 **Junction**，指向插件目录本身）。
文件怎么替换都透过链接读，所以**你改完保存就生效**，不用重跑 install、不用退出 DSH。

为什么不用 `file:`：`file:` 是**按文件硬链接**。任何「删除+重建」的保存方式
（`write`/`edit` 工具、IDE 原子改名、git checkout、解压覆盖）都会换 inode → 断链，
已安装副本停在旧代码。这是早前「改了没生效」的真实根因，实测复现过
（`package.json`、`lib/*.js` 断链后安装副本仍是旧版本）。

改 `link:` 之后实测三种写入方式（原地写 / 删除重建 / 原子改名）**全部即时生效**，
inode 变了也不影响。

> 只有三种情况需要跑 `install.ps1`：新机器首次、新增/删除插件、`list.json` 改动。
> 日常改代码不在其中。`-Force` 可强制重装。

### `install.ps1 -Check` 会检出五类问题并给出修复命令

```
link-junction   正常，改代码即时生效
file-hardlink   file: 形态，可能已断链  → 跑 install.ps1 自动升级为 link:
copy            更旧的复制形态          → 跑 install.ps1
orphan          node_modules 有残留链接但 package.json 无声明（DSH 不会加载）→ 跑 install.ps1
missing         声明了但没装出来        → 跑 install.ps1
```

`orphan` 是 `dsh plugin remove` 的真实副作用：它**只删 `package.json` 里的依赖声明，
却把 `node_modules` 里的 Junction 留在原地**。这种状态插件不会加载，但目录看起来正常，
所以脚本特意以**依赖声明**而不是目录存在来判断，并在重装前先清掉残骸
（删除 Junction 不会影响源目录，已实测）。

```powershell
# 看清单
& "C:\dsh\dshplug\install.ps1" -List
& "C:\dsh\dshplug\plugpush.ps1" -List

# 检查每个插件目录是否合格、是否已装
& "C:\dsh\dshplug\install.ps1" -Check

# 装（新机器 / 新增插件）
& "C:\dsh\dshplug\install.ps1"
& "C:\dsh\dshplug\install.ps1" -Only dsh-synchub

# 推（只有你明确要同步时才推）
& "C:\dsh\dshplug\plugpush.ps1" dsh-synchub "增加设置面板"
& "C:\dsh\dshplug\plugpush.ps1" dsh-synchub "修红点逻辑" -Tag
& "C:\dsh\dshplug\plugpush.ps1" dsh-synchub "看看会提交啥" -DryRun
```

`-Tag` 会按 `package.json` 的 `version` 打一个 `<包名>-v<版本>` 的 tag——
**版本由你决定何时 bump**，不是「一改就自动提交」。

> 两个脚本的 `-RepoRoot` 默认取**脚本自身所在目录**，不再写死路径。
> （早前默认写死 `C:\dsh\dsh-plugins`，而仓库实际克隆在 `C:\dsh\dshplug`，
> 结果开箱就报「找不到清单」。）

## 第一次配远端 + 认证（只做一次）

本机已装 Git for Windows 的 **Git Credential Manager**，
HTTPS + PAT 会弹一次系统登录窗并记住，不用把 token 写进任何文件。

1. 去 GitHub 建一个**私有**仓库 `dshplug`
2. Settings → Developer settings → **Fine-grained token**，只授权这个仓库、只给 `Contents: Read and write`
3. 首次推送（`-Remote` 会顺手把 `origin` 配好）：

```powershell
& "C:\dsh\dshplug\plugpush.ps1" dsh-synchub "init" `
  -Remote "https://github.com/<你的用户名>/dshplug.git"
```

第一次 `git push` 时 GCM 会弹窗，用户名填 GitHub 账号、**密码栏粘贴 PAT**（不是账号密码），
之后凭据存进 Windows 凭据管理器，两台机各做一次。
（SSH 实测全被墙，所以走 HTTPS；`git@github.com:` 那种地址不要用。）

### 本机必须的 git 设置（只有一项）

这台机器上 MinGit 默认的 schannel 后端会失败
（`ACQUIRE_CREDENTIALS_HANDLE_FAILED: SEC_E_NO_CREDENTIALS 0x8009030e`），
必须换 OpenSSL。这是**仓库级**设置，不改全局：

```powershell
git -C C:\dsh\dshplug config http.sslBackend openssl
```

> **网络是间歇的，别把临时状态当结论。**
> 实测同一分钟里：直连一会 `Connection was reset`、一会 25s 后成功；
> 代理（verge-mihomo 在 7897 确实听着）则稳定报
> `TLS connect error: unexpected eof while reading`。
> 两者都会失败，**谁觉得快用谁**，别写死。
>
> 当前仓库级没配代理（直连重试基本能通）。如果你那阵子直连全挂，
> 临时加回来就行，用完可以再拿掉：
> ```powershell
> git -C C:\dsh\dshplug config http.proxy http://127.0.0.1:7897
> # 修好了就删：
> git -C C:\dsh\dshplug config --unset http.proxy
> ```
> 判断标准就一条：`git -C C:\dsh\dshplug ls-remote --heads origin` 能返回 ref
> 就算通；失败先重试 2~3 次再换路 —— 单次失败在这台机器上不代表网络不通。

## 两台机器的安装顺序（重要）

`link:` 规格会把**绝对路径**写进 `profile/package.json`，
而这个文件的跨机同步由 `dsh-synchub` 明确**排除**（它是 danger 级，永不同步），
因为另一台没有同一路径 → **DSH 启动失败**。

```
1. 两台机都把本仓库放在同一个绝对路径 C:\dsh\dshplug（clone 或拷贝）
2. 每台各跑一次  & C:\dsh\dshplug\install.ps1
3. 完全退出 DSH 再打开
4. 再用 dsh-synchub 配好两个同步仓的远端
```

> 之后改源码**即时生效**（`link:` Junction），不用再跑 install；
> 只有「另一台也要拿到」时才跑 `plugpush.ps1` + 那边 `git pull`。
## 写侧边栏面板之前先读 SIDEBAR-DESIGN.md

四个带面板的插件（getbrain / larkcli / gitok / synchub）共用一套 UI 规范：**入口数、纵深、分段控件用法、颜色 token、四态、危险操作闸门、批量上限**。

**→ [SIDEBAR-DESIGN.md](SIDEBAR-DESIGN.md)**

里面全部平台数字都是源码级实测（中栏最小 400px、面板无 padding、切换即卸载 等），不是拍脑袋。改面板 UI 前先过一遍，改完按第 7 节清单自查。

> 首个落地案例：`dsh-getbrain` v2.21.0 已按本规范把 7 个一级入口收敛到 4 个（ADR-009），并补齐了 macOS 净空。

---

## 插件同步 vs 状态同步（边界）
| 东西 | 归谁管 | 为什么 |
|---|---|---|
| 插件源码 + 清单 | **本仓库**（`plugpush.ps1` 显式推） | 需要版本、tag、可回滚 |
| 插件的**安装**（profile 里的 `package.json`） | `dsh-market` | 它管 registry 与 profile 依赖 |
| 会话 / 工作区 / 附件 / 技能文件 / 配置层 | **`dsh-synchub`** | 一套引擎、一份历史、一个面板 |
| 密钥、设备身份、运行时、缓存 | **谁都不管** | 泄露或失效风险，各机各自生成 |
`dsh-synchub` **不同步** `profiles/desktop/package.json`——那里含 `link:C:/dsh/...`
绝对路径，跨机搬运会让 DSH 起不来。插件清单请用 `install.ps1` 在每台机上各自生成。

## 新增一个插件的步骤

1. 根目录建 `<名字>\`，放 `package.json` + `cordis.patch.yml` + `lib\`
2. 在 `list.json` 的 `plugins` 数组加一条（name / dir / version / description / status=active）
3. 本机 `& .\install.ps1 -Only <名字>` → 完全退出 DSH 再打开 → 确认面板/侧栏出现
4. `& .\plugpush.ps1 <名字> "新增 <名字>"` → 另一台 `git pull` + `& .\install.ps1 -Only <名字>`
5. 想发布一个版本点时：bump `package.json` 的 `version`，推时加 `-Tag`

> 第 3、4 步里「装」是必需的：`link:` 需要 pnpm 建一次 Junction。
> 但**之后改这个插件的代码就不用再装了**。

## 归档区（`archive/`）

完成或暂停开发的插件，连同源码、产物、工具、决策记录一起归档到 `archive\<插件名>\`。
**归档区不是插件目录**：`install.ps1` / `plugpush.ps1` 都不读它，`list.json` 也不登记。

| 归档 | 版本 | 归档日 | 说明 |
|---|---|---|---|
| [`dsh-preview-editor`](archive/dsh-preview-editor/README.md) | 1.0.5 | 2026-11-12 | 右侧栏文档预览编辑器：`Edit` 菜单项 + 行号 + 不可见字符标记 |

每个归档目录固定包含 `README.md`（ADR + 机制备忘 + 恢复步骤）、`DEVELOPMENT-LOG.md`、
`source\`、`packages\`、`tools\`、`reference\`。完整规则见 [`archive/README.md`](archive/README.md)。

> ⚠️ `packages\` 里的 `.zip` / `.tgz` 被根 `.gitignore` 忽略，**只在本机存在**。
> 跨机带走产物要手动传压缩包；源码与文档照常跟 git 走。

## 已知限制

- 路径必须两台一致（`C:\dsh\dshplug`）。单位电脑若 DSH 工作区也在 `C:\dsh`，天然满足。
- 0.x 的 caret 不跨 minor：插件若锁 `engines.dsh`，升级 DSH 后要同步更新。
- `list.json` 只是本机注册表，不是 npm registry；`dsh plugin add <包名>` 仍会去 npm 找，
  所以自研插件一律用 `install.ps1`（`link:` 路径）。
