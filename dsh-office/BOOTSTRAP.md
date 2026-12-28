# dsh-office · 安装、验证与排错

> 本文回答**怎么做**。日常用法看 [README.md](README.md)，为什么这样设计看 [ADR.md](ADR.md)，调研结论看 [docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md)。
> 验证基线：**0.2.0 / 2026-12-28 / DSH 0.4.0（桌面）/ Windows / WSL `claude` 发行版 / OfficeCLI 1.0.164 / lark-cli 1.0.101 / python-pptx 1.0.2 / python-docx 1.2.0**。

| 文档 | 回答什么 | 什么时候看 |
|---|---|---|
| [README.md](README.md) | 怎么用、能力矩阵、输出目录 | 使用前 |
| BOOTSTRAP.md（本文件） | 前置安装、更新通道、验证命令、排错 | 换机器、首次用、出问题时 |
| [ADR.md](ADR.md) | 关键决策、代价、已否决方案 | 改代码前 |
| [docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md) | 调研：产出能力整合、Office/WPS 兼容、妙搭发布验证 | 规划时 |

## 0. 更新通道（改了什么要重启？）

| 改了什么 | 怎么生效 | 用户要做什么 |
|---|---|---|
| `lib/index.js`（宿主半） | `dsh-hmr` 的 `root` watcher → 模块热替换（若 profile 配了 hmr.root） | 已配 hmr 时存盘即生效；否则完全退出 DSH 再开 |
| `lib/sml.js` / `lib/style.js` / `py/*.py` | 每次工具调用重新 import / 起进程 | 存盘即生效 |
| `cordis.patch.yml` 的 `config:` | `watchConfig` → recompose | 存盘即可 |
| `package.json` 的 `exports` / `dsh.*` / `version`、**首次新增/更名本插件**、`skills/` 目录新增 | profile reconcile / 首次加载 | **完全退出 DSH 再打开一次**（关窗口只是缩到托盘） |
| 用户级技能 `~/.dsh/skills/research/SKILL.md` | 技能目录只把 name+description 常驻，改了不用重启 | 新会话自动可见；旧会话重开即可 |

## 1. 安装 / 从 dsh-pptx 升级

```powershell
# ① 若之前装过 0.1 的 dsh-pptx，先移除（目录已改名为 dsh-office，旧 link 会断）
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop remove dsh-pptx

# ② 把 list.json 里的 dsh-office 以 link: 方式挂进 desktop profile
& C:\dsh\dw-plugin\install.ps1 -Only dsh-office
```

装完 **完全退出 DSH（托盘退出）再打开**；之后会话里出现 10 个 `office_*` 工具与 `dsh-office` 技能。

- 不要用 `dsh plugin add`（自研插件不在 npm）。
- 核对 profile：`~\.dsh\profiles\desktop\package.json` 有 `"dsh-office": "link:C:/dsh/dw-plugin/dsh-office"`，且 `node_modules\dsh-office\lib\index.js` 存在；不再有 `dsh-pptx`。
- 别的机器：把 `dsh-office/` 目录连同仓库一起带走跑 `install.ps1 -Only dsh-office`；或把仓库根 `github:mengfanchun2017/dshwp-plugin#path:/dsh-office` 配进 bundle 列表（待 push 后生效）。

## 2. 前置条件（按需装，不是全部必装）

先跑一次工具 `office_doctor`（在 DSH 会话里让 Agent 调用），它会逐项给出 ok/fix。手工等价命令：

### 2.1 Python 三件套（必装）

```powershell
$py = "$env:USERPROFILE\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
& $py -m pip install python-pptx python-docx Pillow
& $py -m pip install pillow-heif        # 可选：iPhone HEIC 照片
```

- `python-pptx` 1.0.2：本地 `.pptx` 生成与质检。
- `python-docx` 1.2.0：本地 `.docx` 生成（`office_build` 新依赖）。
- Pillow 13.0.0：`office_image` 与 HTML 内嵌图处理。
- 插件自动探测 `DSH_PPTX_PYTHON` → 运行时 Python → `python`；也可在 config 写 `pythonPath`。

### 2.2 lark-cli 与账户（线上发布必装）

- 同仓库 `dsh-larkcli` 自带：`C:\dsh\dw-plugin\dsh-larkcli\lark-cli-win\lark-cli.exe`（1.0.101）。
- 账户目录：插件自动探测 `C:\dsh\data-larkcli\accounts\work`（次选 `default`）；也可用环境变量 `LARKSUITE_CLI_CONFIG_DIR` 或 config `larkConfigDir`。多账户时显式指定或调用时传 `configDir`。
- 需要的能力：`docx` 文档 / 云盘（Slides、Word、md 文件导入）/ **妙搭 apps**（HTML 发布）。用 `lark_doctor` / `lark_status` 确认 user 身份 ready。
- 注意：飞书导入默认落在云空间根目录；要指定目录传 `folder_token`。

### 2.3 WSL OfficeCLI（可选）

```bash
# WSL 发行版 claude 内
curl -fsSL https://raw.githubusercontent.com/.../install.sh | sh   # 或 npm i -g officecli
officecli --version    # 1.0.164
```

- 插件按 `wslDistro`（默认 `claude`）→ `bash -lc "export PATH=$HOME/.local/bin:$PATH; exec officecli '<arg>' ..."` 调用（参数逐个单引号转义，不依赖 wsl 参数透传）。
- 只影响 `office_officecli`；`office_build` / `office_publish` 不依赖它。

### 2.4 本机 Office / WPS

- PowerPoint（Office16）已装：用于打开本地成品目视复核、导出视频/PDF。
- WPS 无公开命令行，不自动化；兼容在 OOXML 层（见 README §七）。

### 2.5 妙搭发布前提（重要）

- 只需 lark-cli 的 user 身份有妙搭应用权限；`office_publish(kind:"html")` 会自动 `apps +create --app-type html`（不给 `app_id` 时）→ `apps +html-publish` → 轮询 `apps +release-get` 到 `finished` 返回 `online_url`。
- **入口文件必须叫 `index.html`**：插件自动把成品复制到 `<outputDir>\.office-publish\<时间戳>_<名>\index.html` 再发布，不污染用户目录。
- **同事授权 / 可用范围**：创意模式（html）应用不支持 CLI 设置（`apps +access-scope-set` 返回 40002）。发布后在**妙搭后台 → 应用 → 分享/权限**设置；`office_publish` 传 `access_scope` 失败只进 `warnings`，不影响发布结果。
- 更新同一链接：再次调用时带上次返回的 `app_id`；`online_url` 不变。

## 3. 验证基线（本机实测结果）

| 项 | 结果 |
|---|---|
| `node --test dsh-office/test/plugin.test.mjs` | **8/8 pass**（含 Markdown→四件套生成） |
| `office_doctor` | `核心就绪；可选未装：wps`（python / python-pptx / python-docx / pillow-heif / lark-cli / lark-config / officecli / powerpoint / outputDir 全 OK） |
| 技能注册 | 桩 ctx 下 `skills.registerProvider` 收到 `dsh-office` |
| `office_build` 样例 | `C:\vibefiles\_office_demo\out\dsh-office-demo.{md,html,docx,pptx}`，stats `{blocks:16, headings:6, tables:1, lists:8, chars:837}` |
| `office_publish` html | 更新测试应用 `app_17mv5x0q4fm` → `finished` → `https://hv5zjf4j8yb.feishu.cn/page/UKEomB8v0dTwfRao9MacaGw7n3b` |
| `office_publish` pptx | 飞书 Slides `https://hv5zjf4j8yb.feishu.cn/slides/IbLYspQ6olwSFLdke4ic1378nAt` |
| `office_publish` docx | 飞书云文档 `https://hv5zjf4j8yb.feishu.cn/docx/MaLqdo5s9oB8DjxE7EFciRBGnkd` |
| `office_publish` md | 飞书云文档 `https://hv5zjf4j8yb.feishu.cn/docx/Paz6daO0mo6bYgxaNRwcu8HnnXZ` |
| `office_publish` md（as_drive_file） | 云盘 .md 原件 `https://hv5zjf4j8yb.feishu.cn/file/CzGwbGF71o6z1LxsZigcyFIanSe` |

> 以上是 2026-12-28 用真实 lark-cli 账号跑的结果（mock ctx 调本插件 apply，未经过在线 Host）。重启 DSH 后新会话里调 `office_doctor` 复核即可。

## 4. 排错表

| 现象 | 原因 | 怎么办 |
|---|---|---|
| 工具列表里没有 `office_*` | 新增/更名插件后未重启；或旧 `dsh-pptx` 仍在 | 完全退出 DSH 重开；`dsh plugin --profile desktop remove dsh-pptx` 后重装 |
| `office_publish` 报 `not configured` | 没找到 lark 账户目录 | 设 `LARKSUITE_CLI_CONFIG_DIR` 或 config `larkConfigDir`；`lark_status` 确认 |
| html-publish 报 `--path is missing index.html` | 入口文件名不是 index.html | 插件已自动 staging；手工排查看 `<outputDir>\.office-publish\` |
| `apps +access-scope-*` 40002 | 创意模式应用不支持 CLI 可用范围 | 去妙搭后台设置分享/权限 |
| 发布 html 返回 `status: failed` | 页面含禁止内容/构建失败 | 看返回的 `error_logs`；确认 HTML 自包含、无外链脚本 |
| `office_build` 报缺 `docx` | 未装 python-docx | `python -m pip install python-docx` |
| `office_build` 报缺 `pptx` | 未装 python-pptx | `pip install python-pptx` |
| 中文在 PPT 断行/字体不对 | 字体回退 | `office_normalize_fonts` + 打开目视；字号统一档 |
| `office_publish(kind:"pptx")` 导入后页数不对 | Markdown 分页规则（`##` 一节/超 8 条续页） | 看 `office_build` 返回 stats；复杂版式改用 SML/OfficeCLI |
| `office_publish(kind:"md")` 想要本地文件而不是云文档 | 缺省走 `docs +create` | 传 `as_drive_file:true` |
| `office_image heic2jpg` 失败 | 缺 pillow-heif | `pip install pillow-heif` |
| `office_officecli` 失败 | WSL 未起/无 officecli | `wsl -d claude -- bash -lc "export PATH=\$HOME/.local/bin:\$PATH; officecli --version"` |
| lint 报中英文空格/小字/越界 | 规则命中 | 按 lint 的 `warnings` 逐条改；装饰性出血人判断 |

## 5. 目录与清理约定

- 插件目录 `dsh-office/` 内**只有**通用代码、文档、测试、图标、locale、bundled 技能；**不放**任何个人产物、截图、导出的 XML/PPTX、`__pycache__`。
- 个人成品默认落 `C:\vibefiles\`（`outputDir` 可改）；本次竞聘材料已迁到 `C:\vibefiles\<项目名>\{工作过程,交付文件}\`。
- 线上测试样例（妙搭 app `app_17mv5x0q4fm` 与 3 个飞书文档）保留在用户账号下可作演示；不要时在飞书/妙搭里删即可。
