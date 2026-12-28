# dsh-pptx · 安装、验证与排错

> 本文回答**怎么做**。日常用法看 [README.md](README.md)，为什么这样设计看 [ADR.md](ADR.md)，调研结论看 [docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md)。
> 验证基线：**0.1.0 / 2026-12-28 / DSH 0.4.0（桌面）/ Windows / WSL `claude` 发行版 / OfficeCLI 1.0.164**。

| 文档 | 回答什么 | 什么时候看 |
|---|---|---|
| [README.md](README.md) | 怎么用、工具、样式、输出目录 | 使用前 |
| BOOTSTRAP.md（本文件） | 前置安装、更新通道、验证命令、排错 | 换机器、首次用、出问题时 |
| [ADR.md](ADR.md) | 关键决策、代价、已否决方案 | 改代码前 |
| [docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md) | 调研：产出能力整合建议、Office/WPS 兼容 | 规划时 |

## 0. 更新通道（改了什么要重启？）

| 改了什么 | 怎么生效 | 用户要做什么 |
|---|---|---|
| `lib/index.js`（宿主半） | `dsh-hmr` 的 `root` watcher → 模块热替换（若 profile 配了 hmr.root） | 已配 hmr 时存盘即生效；否则完全退出 DSH 再开 |
| `lib/sml.js` / `lib/style.js` / `py/*.py` | 每次工具调用重新 import / 起进程 | 存盘即生效 |
| `cordis.patch.yml` 的 `config:` | `watchConfig` → recompose | 存盘即可 |
| `package.json` 的 `exports` / `dsh.*` / `version`、**首次新增本插件** | profile reconcile / 首次加载 | **完全退出 DSH 再打开一次**（关窗口只是缩到托盘） |

## 1. 安装

```powershell
# 本仓库开发机：把 list.json 里的 dsh-pptx 以 link: 方式挂进 desktop profile（首次或清单变化后跑一次）
& C:\dsh\dw-plugin\install.ps1 -Only dsh-pptx
```

装完 **完全退出 DSH（托盘退出）再打开**；之后会话里 `pptx_*` 工具可见。

- 不要用 `dsh plugin add`（自研插件不在 npm）。
- 别的机器：把 `dsh-pptx/` 目录连同本仓库一起带走，运行 `install.ps1 -Only dsh-pptx`；或把仓库根 `github:mengfanchun2017/dshwp-plugin#path:/dsh-pptx` 配进 bundle 列表（待 push 后生效）。

## 2. 前置条件（按需装，不是全部必装）

先跑一次工具 `pptx_doctor`（在 DSH 会话里让 Agent 调用），它会逐项给出 ok/fix。手工等价命令：

### 2.1 Python 三件套（必装）

```powershell
$py = "$env:USERPROFILE\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
& $py -m pip install python-pptx Pillow pillow-heif
```

- 插件默认按上面的 DSH 运行时 Python 找；找不到用 `python`；也可在 config `pythonPath` 指定。
- `python-pptx` 与 `Pillow` 用于 PPTX 质检/字体归一化/图片加工；`pillow-heif` 只用于 iPhone `.heic` 照片转 JPG（可选）。
- 注意：`pip install pillow-heif` 会把 Pillow 升到 13.x（本机实测 12.3→13.0，原有 python-pptx 正常）。

### 2.2 lark-cli（飞书 Slides/Docs 桥，可选）

- 最省事：在 DSH 里已装 `dsh-larkcli` 插件，本插件会自动找到 `C:\dsh\dw-plugin\dsh-larkcli\lark-cli-win\lark-cli.exe`。
- 账户：`dsh-larkcli` 的账户目录在 `C:\dsh\data-larkcli\accounts\<账户名>`；在 config 里设 `larkConfigDir` 指向它（或每次调用传 `configDir`）。
  - 本机这次用的是 `work` 账户（公司租户），默认账户 `default` 也行但部分文档不在其权限内。
- 若要自己装：`lark-cli` 官方发布包解压得 `lark-cli.exe`，在 config `larkCliPath` 指定。
- 没有 lark-cli 时：`pptx_feishu_slides` 会报错并提示；其余本地能力（lint / 图片 / PPTX 质检 / 字体归一 / OfficeCLI）不受影响。

### 2.3 OfficeCLI（本地 docx/xlsx/pptx 原生编辑，可选）

- 位置：已装在 WSL 发行版 `claude`（Ubuntu）里的 `~/.local/bin/officecli`，版本 1.0.164；配置 `~/.officecli/config.json`（自动更新记录）。
- 安装（在 WSL 里）：
  ```bash
  curl -fsSL https://d.officecli.ai/install.sh | bash
  # 如遇 Couldn't find a valid ICU package：装 libicu（apt-cache search libicu），或 export DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1
  ```
- 它是 .NET 应用，跨平台（Linux 版装在 WSL，Windows 侧也可另装）；官方仓库 [officecli/officecli](https://github.com/officecli/officecli) / 站点 [officecli.io](https://officecli.io/)。
- 本机 WSL 发行版名是 **`claude`**（不是 Ubuntu）；换机器若发行版名不同，改 config `wslDistro`。
- 注意：`wsl.exe` 执行 `bash -lc 'script' 额外参数` 会丢参数（实测 `$#=0`）；插件内部把参数逐个 shell-quote 成一条命令，已规避。手工在 PowerShell 里用 `wsl -d claude -- bash -lc "officecli --version"` 时不要把参数写在 script 之后。

### 2.4 PowerPoint / WPS（本地打开，可选，不参与脚本质检）

- 本机已装 Microsoft PowerPoint（`C:\Program Files\Microsoft Office\Root\Office16\POWERPNT.EXE`）；本机**未装 WPS**。
- WPS 没有公开命令行/无头编辑接口：`pptx_normalize_fonts` 与 `pptx_layout_report` 直接读写 OOXML（`.pptx` 是 zip+XML），**不需要** Office 或 WPS 进程，所以 WPS 未装也能做兼容处理。WPS 里的实际打开效果仍需在装有 WPS 的机器上目视确认。
- 兼容性调整只在 OOXML 层（字体显式 `a:latin/a:ea/a:cs`、不做自动编号、几何越界/重叠报告），不保证 PowerPoint 与 WPS 像素级一致（详见调研文档 §3）。

### 2.5 本机缺失时怎么办

- `pptx_doctor` 会把缺失项列在 `items` 里并给 `fix`（安装命令）；必装项缺失 → `ok:false`，其余可选缺失 → `ok:true, ready:'core-ready-optional-missing'`。
- 工具执行缺依赖时返回 `{ok:false, error, hint}`，不静默降级。
- Agent 可自行按 `fix` 安装（Python 包、WSL officecli），涉及系统级安装/改配置的先向用户说明。

## 3. 验证

```powershell
$node = "$env:USERPROFILE\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
# 语法检查
& $node --check C:\dsh\dw-plugin\dsh-pptx\lib\index.js
& $node --check C:\dsh\dw-plugin\dsh-pptx\lib\style.js
& $node --check C:\dsh\dw-plugin\dsh-pptx\lib\sml.js
# 7 项 smoke（SML 构建/lint/主题/宿主工具注册/Python 质检+图片加工）
& $node --test C:\dsh\dw-plugin\dsh-pptx\test\plugin.test.mjs
```

本机 2026-12-28 实测：7/7 pass；`pptx_doctor` 结果——python/Pillow 13.0.0/python-pptx 1.0.2/pillow-heif 1.9.0/lark-cli 1.0.101/lark-config/officecli 1.0.164/PowerPoint/outputDir 全部 OK，仅 `wps` 缺失（可选，本机未装）。

`pptx_doctor` 手工等价命令：

```powershell
$py -c "import PIL, pptx, pillow_heif; print(PIL.__version__, pptx.__version__, pillow_heif.__version__)"
& C:\dsh\dw-plugin\dsh-larkcli\lark-cli-win\lark-cli.exe --version
wsl -d claude -- bash -lc "export PATH=\$HOME/.local/bin:\$PATH; officecli --version"
Test-Path 'C:\Program Files\Microsoft Office\Root\Office16\POWERPNT.EXE'
```

## 4. 排错

| 现象 | 原因 | 处理 |
|---|---|---|
| 会话里没有 `pptx_*` 工具 | 首次新增 bundle 未重启 / 未装 | `install.ps1 -Only dsh-pptx`，**完全退出 DSH** 再开 |
| `pptx_layout_report` 返回 "no output" / 缺库 | python-pptx 未装或 path 不是 DSH 运行时 | 跑 `pptx_doctor`；pip install python-pptx Pillow |
| `pptx_officecli` 报 `Required command was not provided` | wsl 参数传递问题（已修，若再遇） | 确认插件版本 ≥0.1.0 且 index.js 含 `officecliScript`；用 `pptx_officecli {args:["--version"]}` 验证 |
| OfficeCLI 报 ICU 错 | .NET 缺 libicu | WSL 里 `export DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1`，或 apt 装 libicu |
| `pptx_feishu_slides` 报缺 scope / 3380002 | lark-cli 账户无该文档权限或 scope 不足 | 换 `configDir`（work 账户）；或在 dsh-larkcli 面板申请权限；只读 docx 与 slides 是不同接口 |
| xml_get 写不出文件 | `--output` 必须是 cwd 内相对路径 | 插件已自动切 cwd 到输出目录并传 `./文件名`；报错先看是否目录不可写 |
| HEIC 转 JPG 失败 | 缺 pillow-heif | `$py -m pip install pillow-heif` |
| 导出 pptx 后 WPS/PowerPoint 断行不同 | 字体回退/度量不同（见调研 §3） | `pptx_normalize_fonts` + 打开目视复核；必要时减少小字/改用统一字体 |
| 报告里出现 decoration 越界（如 P9 圆形） | 有意的出血装饰 | 人判断；不是错误 |

## 5. 目录与清理约定

- 插件目录 `dsh-pptx/` 内**只有**通用代码、文档、测试、图标、locale；**不放**任何个人产物、截图、导出的 XML/PPTX。
- 个人产物/过程文件默认落 `C:\dsh-file\`（本次竞聘材料已迁到 `C:\dsh-file\<项目名>\`）。
