# dsh-office · Moffice

> 文档分工：本文件回答**怎么用**；[BOOTSTRAP.md](BOOTSTRAP.md) 回答**怎么安装、验证、排错**；[ADR.md](ADR.md) 回答**为什么这样做、代价是什么**；[docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md) 是产出能力整合调研（含 WSL f* 技能盘点、Office/WPS 兼容）。

| 文档 | 回答什么 | 什么时候看 |
|---|---|---|
| README.md（本文件） | 能力矩阵、工具、样式、输出约定 | 日常使用前 |
| [BOOTSTRAP.md](BOOTSTRAP.md) | 前置安装、验证、更新通道、排错 | 换机器、首次用、出问题时 |
| [ADR.md](ADR.md) | 关键决策、已否决方案、反面代价 | 改代码前 |
| [docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md) | 为什么只抽一个插件、Office/WPS 兼容、妙搭发布验证 | 规划时 |

版本 **0.2.0**（2026-12-28；原名 `dsh-pptx` 0.1.0，同日更名扩围）· Windows · DSH `0.4.0` · `desktop` profile
**仅宿主半**（10 个工具 + 1 个随插件自动注册的技能 `dsh-office`，无浏览器面板）

---

## 一、它做什么：一份 Markdown，本地四格式 + 线上四去向

| 格式 | 本地成品（`office_build`） | 线上去向（`office_publish`） | 飞书侧形态 |
|---|---|---|---|
| 演示（PPT） | `.pptx`（python-pptx，16:9 自动分页） | `kind:"pptx"` → 飞书 **Slides** | `drive +import --type slides` |
| 文档（DOC） | `.docx`（python-docx） | `kind:"docx"` → 飞书**云文档** | `drive +import --type docx` |
| Markdown | `.md` | `kind:"md"` → 飞书**云文档**（缺省）或云盘 `.md` 文件（`as_drive_file:true`） | `docs +create --doc-format markdown` / `drive +upload` |
| 网页（HTML） | `.html`（内嵌 CSS 的自包含单页） | `kind:"html"` → **妙搭 HTML 页面**（`https://<租户>/page/<meta_token>`） | `apps +create --app-type html` → `apps +html-publish` → `apps +release-get` 轮询到 `finished` 拿 `online_url` |

**安装即得**：`dsh-office` 插件自带技能 `skills/dsh-office/SKILL.md`，装上插件后 Agent 自动知道「先 `office_doctor` → 写 Markdown → `office_build` → `office_publish`」。

另外保留 PPT 生产过程中的全部确定性工具（从 v0.1 `dsh-pptx` 继续）：

1. `office_doctor` —— 前置体检：Python / Pillow / python-pptx / **python-docx** / pillow-heif、lark-cli 与账户目录、WSL OfficeCLI、PowerPoint/WPS、输出目录；缺什么给安装命令。必装只有 Python 四件套（Pillow、python-pptx、python-docx+ 可选 pillow-heif）与可写目录。
2. `office_style_list` —— 7 套配色主题 + 3 档字号阶梯（standard / large ×1.25 / projection ×1.4）+ 版式硬约束。
3. `office_lint_sml` —— 飞书 Slides SML 静态检查：越界、字号过小、`<content>` 缺 fontSize、外链图片、中英文间多余空格、自动编号列表、编号未零填充/不连续。
4. `office_layout_report` —— 本地 `.pptx` 只读质检：页数、形状/图片/字符、越界、文本框/图片重叠、字体字号分布、<9pt 小字、缺 `a:ea`（PowerPoint/WPS 字体回退风险）。
5. `office_normalize_fonts` —— 把所有 run 的 `a:latin/a:ea/a:cs` 统一写全（默认 Microsoft YaHei），输出新文件，不覆盖输入。
6. `office_image` —— HEIC→JPG、trim、crop、resize、多图 `stack` 拼长图、`html2png`（Edge 无头截图，无水印表格）。
7. `office_feishu_slides` —— 飞书 Slides 细粒度操作：`xml_get / slide_update / slide_add / media_upload / export_pptx / doc_fetch`。
8. `office_officecli` —— WSL 里的 OfficeCLI（原生 OpenXML，docx/xlsx/pptx 通用，模板合并/复杂编辑/validate）。
9. `office_build` —— **Markdown → 本地 md/html/docx/pptx**。
10. `office_publish` —— **本地成品 → 飞书 Slides / 云文档 / 云盘 / 妙搭 HTML**。

**它不做什么**：不做 WPS 自动化（WPS 无公开 CLI）；不做网络爬虫（调研方法见独立技能 `research`）；不存凭据（复用 `dsh-larkcli` 的账户目录）；不把个人成品写进插件仓库。

## 二、输出目录（重要）

- 个人成品、过程文件统一放 **`C:\vibefiles\`**（全局约定；`outputDir` 默认值，可改 config）。
- 插件目录只放通用代码/文档/测试；本次更名前的个人产物已迁到 `C:\vibefiles\<项目名>\{工作过程,交付文件}\`。
- 建议每次任务 `C:\vibefiles\<项目>\`：源稿 `*.md`、成品 `*.html/*.docx/*.pptx`，过程放 `<项目>\工作过程\`。
- `office_publish(kind:"html")` 会在 `outputDir\.office-publish\` 下做临时 staging（妙搭要求入口文件名为 `index.html`），这是唯一自动生成的过程目录。

## 三、配置（`cordis.patch.yml` 的 `config:`，全部可选）

| key | 默认 | 说明 |
|---|---|---|
| `outputDir` | `C:\vibefiles` | 个人产物根目录；工具相对路径都相对它解析（环境变量 `DSH_PPTX_OUTPUT_DIR` 兼容旧名） |
| `pythonPath` | 自动探测 DSH 运行时的 `python.exe` → `python` | `DSH_PPTX_PYTHON` |
| `larkCliPath` | 同仓库 `dsh-larkcli\lark-cli-win\lark-cli.exe` → `lark-cli` | `DSH_PPTX_LARK_CLI` |
| `larkConfigDir` | 自动找 `C:\dsh\data-larkcli\accounts\work`（次选 `default`）；也可用 `LARKSUITE_CLI_CONFIG_DIR` | 多账户时显式指定 `...\accounts\<账户>` 或每次传 `configDir` |
| `wslDistro` | `claude` | 运行 OfficeCLI 的 WSL 发行版 |

## 四、怎么“写进去”：源稿约定 + office_build

在 Markdown 里直接写，工具按此解析：

- 第一个 `#` 是文档标题/PPT 封面标题；`##` 在 PPT 里各起一页（>约 8 条要点自动“（续）”分页）；`###` 是加粗子要点。
- `- ` / `1. ` 列表、`**粗体**`、`*斜体*`、`` `code` ``、`[文字](url)`、`>` 引用、``` 代码块、`|` 表格（PPT 自动单独成表页，最多 11 行）。

```
office_build {
  "source": "C:/vibefiles/<项目>/<名>.md",
  "out_dir": "C:/vibefiles/<项目>",
  "formats": ["md","html","docx","pptx"],   // 缺省全四种
  "theme": "navy"                            // 缺省 navy
}
```
返回 `{ok, files:{md,html,docx,pptx}, stats}`。

## 五、线上发布：office_publish

```
office_publish { "kind": "html",  "path": "C:/vibefiles/<项目>/<名>.html", "name": "页面标题" }
office_publish { "kind": "pptx",  "path": "…/<名>.pptx", "name": "线上标题", "folder_token": "可选" }
office_publish { "kind": "docx",  "path": "…/<名>.docx", "name": "线上标题" }
office_publish { "kind": "md",    "path": "…/<名>.md",   "name": "线上标题" }            // → 飞书云文档
office_publish { "kind": "md",    "path": "…/<名>.md",   "as_drive_file": true }        // → 云盘 .md 文件
office_publish { "kind": "html",  "path": "…/<名>.html", "app_id": "<上次的 app_id>" }  // 更新同一链接
```

**妙搭 HTML 发布实测要点（2026-12-28）**
- `apps +create --app-type html --name <名>` → 返回 `app_id`；`apps +html-publish --app-id <id> --path ./index.html` → 返回 `release_id`；轮询 `apps +release-get --app-id <id> --release-id <rid>` 到 `status:"finished"` 时给 `online_url`（形如 `https://hv5zjf4j8yb.feishu.cn/page/<meta_token>`）。
- `--path` 必须是文件名为 `index.html` 的文件或含 `index.html` 的目录（CLI 会拒绝别的文件名）——插件已自动 staging。
- **创意模式（html）应用的“可用范围/访问权限”不支持 CLI 查询或设置**（`apps +access-scope-get/set` 返回 40002：“创意模式应用不支持…请前往妙搭后台操作”）。把 `online_url` 给同事看之前，需要在**妙搭后台 → 应用 → 分享/权限**里设置可用范围（如同事/组织内可见）；`office_publish` 的 `access_scope` 参数只是尝试，失败进 `warnings`，不影响发布。
- 实测样例（保留为演示）：https://hv5zjf4j8yb.feishu.cn/page/UKEomB8v0dTwfRao9MacaGw7n3b （app `app_17mv5x0q4fm`，内容随 `office_publish` 更新）。

## 六、主题与字号

`office_style_list` 返回完整色值。主题：`navy`（默认/原稿风 `#1F4E79`）、`midnight-executive`、`coral-energy`、`forest-moss`、`charcoal-minimal`、`ocean-gradient`、`academic-navy`。
字号阶梯：`standard`（标题 22 / 正文 8 / 脚注 6.6）、`large`（×1.25）、`projection`（×1.4）。

SML 硬规则（`office_lint_sml` 会查）：标题 ≥22pt；`<content>` 必须显式 `fontSize`；中英文/数字之间不加 ASCII 空格；有序列表手写 `01. 02. … 10.` 零填充并设 `marginLeft/indent`，**不要** `list="number"`/`<ol>`（飞书回读常显示全 1.）；图片只写 `file_token` 或 `@./相对路径`，禁 http(s) 外链。

## 七、Office / WPS 兼容

PowerPoint 与 WPS 读同一份 OOXML；渲染引擎不同（字体回退/断行/连接线几何）不保证像素级一致。可自动化部分：`office_layout_report`（缺 `a:ea`、小字、越界、重叠）+ `office_normalize_fonts`（显式 `a:latin/a:ea/a:cs`）+ 源头 SML lint。本机装了 PowerPoint，未装 WPS；WPS 无公开 CLI，最终需在目标软件目视确认。详见调研文档 §3。

## 八、随插件技能与调研技能

- **`dsh-office` 技能**：随插件安装自动出现在技能目录（`skills/dsh-office/SKILL.md`，provider `dsh-office`）。内容：体检 → 写 Markdown → `office_build` → `office_publish` → 交付前质检 → SML 改页规范 → 反面模式。
- **`research` 技能**：独立的 DSH 用户级技能（`~/.dsh/skills/research/SKILL.md`），从 WSL `claude` 的 `fresmethod`（四维研究框架）+ `fstander-report`（四套报告模板、判断主线底稿、数据三级分级与引用纪律）提取，搜索用 DSH 自带 `web_search / multi_search / research`。调研成稿后调 `office_build`/`office_publish` 交付。

## 九、已知边界

- `office_build` 的 Markdown 解析是轻量实现（标题/段落/列表/粗斜体/行内 code/链接/代码块/引用/管道表格）；不解析 HTML 内嵌、脚注、数学公式；复杂版式请改调 `lib/sml.js`（飞书 Slides）、OfficeCLI（本地 Office）或 `office_feishu_slides`。
- `office_layout_report` 只比文本框与图片重叠；装饰性出血/connector 可能误报，人判断。
- 文件导入 `/ 云文档创建` 返回体随 lark-cli 版本略有差别（`data.url` / `data.token` / `data.document.url`），插件原样透传 JSON。
- 无浏览器面板；无远程提交/推送。
