---
name: dsh-office
description: |
  用 dsh-office（Moffice）工具链做办公交付物：一份 Markdown 源稿 → 本地 .md/.html/.docx/.pptx 四件套（office_build）
  → 线上飞书 Slides / 飞书云文档 / 云盘 .md / 妙搭 HTML 页面（office_publish）。覆盖前置体检、主题与字号、
  飞书 Slides SML 构建与 lint、本地 PPTX 质检与 PowerPoint/WPS 字体归一化、图片加工、OfficeCLI 高级编辑。
  当用户要写报告/方案/PPT/Word/网页、要把文档发到飞书或妙搭、或要改已有飞书 Slides / 本地 pptx 时使用。
---

# dsh-office — 办公交付物一站式（Markdown 源稿 → 本地 + 线上）

本技能随 `dsh-office` 插件自动提供（安装插件即有）。它只负责“怎么把这套工具用对”：**先一份 Markdown 源稿，再由工具生成所有格式**，保证本地与线上一致。

## 0. 先体检（每次新机器 / 第一次调用）

调用 `office_doctor`（无参）。看返回的 `items`：
- `required: true` 未 OK → 按 `fix` 安装（Python 的 `python-pptx` `python-docx` `Pillow`）。
- `lark-cli` / `lark-config` 未 OK → 飞书线上发布不可用；本地四格式仍可用。
- `officecli` 未 OK → `office_officecli` 不可用；`office_build`/`office_publish` 不受影响。
- `wps` 未 OK 只是本机没装 WPS，不影响任何工具（兼容处理在 OOXML 层）。
- `outputDir` 默认 `C:\vibefiles`（个人成品根目录），与插件仓库分开；不要把成品写回 `dw-plugin`。

## 1. 写什么：先写 Markdown 源稿（唯一源）

用普通 Markdown（`#` 标题、`##` 章节、`-` 列表、`|` 表格、``` 代码块、`>` 引用、`**粗体**`、`[链接](url)`）。
- 第 1 个 `#` 是一级标题（用于 PPT 封面 / 文档标题 / HTML `<title>`）。
- **PPT 规则**：每个 `##` 是一页；其下 `- ` 列表成为要点（超过约 8 条自动续页）；`###` 成为加粗子要点；表格自动单独成页。
- 没有 `#`/`##` 的纯段落也可生成（PPT 会自动按“内容”分页）。

产出脚本放在 `C:\vibefiles\<项目>\工作过程\` 或当前工作区，成品放 `C:\vibefiles\<项目>\`（或调用时传 `out_dir`）。

## 2. 本地四格式：`office_build`

```
office_build {
  "source": "C:/vibefiles/<项目>/<名>.md",   // 或 "markdown": "全文"
  "title": "可选，覆盖首行 #",
  "out_dir": "C:/vibefiles/<项目>",           // 可选；默认 C:\vibefiles\<slug>\
  "formats": ["md","html","docx","pptx"],     // 可只选；默认全部四种
  "theme": "navy"                             // 可选：7 套之一（见 office_style_list）
}
```
返回 `files.{md,html,docx,pptx}` 绝对路径 + `stats`。四种格式一次生成、内容同源。
- `.html` 自包含（内嵌 CSS、无外链），可直接用浏览器打开，也可被 `office_publish kind=html` 发妙搭。
- `.docx` 含标题层级、列表、表格、代码块（python-docx）。
- `.pptx` 16:9（python-pptx）：封面 + 按 `##` 分页 + 表格页 + 页码。
- 主题：`navy`（默认/原稿风）、`midnight-executive`、`coral-energy`、`forest-moss`、`charcoal-minimal`、`ocean-gradient`、`academic-navy`。

## 3. 线上发布：`office_publish`

| 本地成品 | kind | 线上去向 | 说明 |
|---|---|---|---|
| `.pptx` | `pptx` | 飞书 **Slides** | `drive +import --type slides`；返回 token/link |
| `.docx` | `docx` | 飞书 **云文档 Docx** | `drive +import --type docx` |
| `.md` | `md` | 飞书 **云文档 Docx**（默认）或 **云盘 .md 文件**（`as_drive_file:true`） | `docs +create --doc-format markdown` / `drive +upload` |
| `.html` | `html` | **妙搭 HTML 页面**（`https://<租户>/page/<meta_token>`） | 无 `app_id` 时先 `apps +create --app-type html`，再 `apps +html-publish`，轮询 `apps +release-get` 直到 `status=finished` 拿 `online_url`；传 `app_id` 则更新同一个链接 |

- 发布前先 `office_build` 出本地文件；`path` 传本地绝对路径（或相对 `outputDir`）。
- `name` 是线上标题/应用名；`folder_token` 可指定飞书文件夹/知识库节点（不传则云空间根目录）。
- 同一份 HTML 要更新 → 传上一次返回的 `app_id`，会得到同一链接的新版本。
- **妙搭创意模式（html）应用的“可用范围”不支持 CLI 设置**（实测返回 code 40002：创意模式应用不支持查询/设置可用范围，请前往妙搭后台操作）。把返回的 `online_url` 给用户，并提醒：同事访问/授权需在妙搭后台 → 应用 → 分享/权限里设置。`office_publish` 传 `access_scope` 时会尝试，失败记录在 `warnings`，不影响发布成功。
- 飞书发布需要 `lark-cli` 与 `larkConfigDir` 可用（`office_doctor` 会报）；返回 JSON 中 `ok=false` 时读 `error/raw`，不要假装成功。

## 4. 改已有飞书 Slides（SML）—— 进阶但常用

**不要整页重画**，按页改：
1. `office_feishu_slides {action:'xml_get', presentation:'<wiki/slides URL 或 token>', slide_id:'<某页>' , output:'a.xml'}` 或整份读。
2. 用 `lib/sml.js` 的助手（或参考已有 XML）构造/修改 `<slide>`；或直接编辑取回的片段。
3. `office_lint_sml {path:'…'}` 先查越界 / 字号 / 中英文空格 / 编号列表。
4. `office_feishu_slides {action:'slide_update', presentation, slide_id, xml_path}` 整页写回（没写的元素会被删）；新增页用 `slide_add`。
5. `office_feishu_slides {action:'export_pptx', presentation, dir, name}` 导出本地 pptx → `office_layout_report {path}` 复核 → 需要时 `office_normalize_fonts`。

SML 硬规则（`office_lint_sml` 会拦）：
- 坐标基于 960×540；所有 `shape/img` 的 `topLeftX/Y + width/height` 必须落在画布内（装饰性出血除外，需人判断）。
- `<content>` 必须显式 `fontSize`；不要依赖服务端默认字号。正文别低于 8pt；脚注别低于 6.4pt。
- **字号 ×1.25 = 大字版/投影版**；用 `scaleFontSizes(xml, 1.25)` 统一放大，不要分头改。
- 中文与英文/数字之间**不加 ASCII 空格**（"AI" 前后不空格；标题数字与名称之间用全角空格 `　` 或不分隔）。
- 有序列表**手写编号**并用零填充（`01. 02. … 10.`）且设 `marginLeft`/`indent` 等宽；不要用 SML 的 `list="number"` / `<ol>`（服务端回读后常全显示成 1.）。
- 图片：`src` 只能是 `file_token` 或 `@./相对路径`（`+add-slide`/`+update-slide` 自动上传替换）；禁止 http(s) 外链。尺寸比例与图片一致，避免被裁。
- 主题一页只用一套色；卡片本页统一配色；卡片与图、文字对齐。

## 5. 质检与兼容（PowerPoint / WPS）

- `office_layout_report {path:'x.pptx'}`：页数/字体/字号分布、越界、文本框与图片重叠、<9pt 小字、缺 `a:ea` 的 run（字体回退风险）。报告是**复核清单**，装饰性出血/connector 可能误报，人判断。
- `office_normalize_fonts {path:'x.pptx', out:'x-normalized.pptx'}`：把全部 run 的 `a:latin/a:ea/a:cs` 显式写成 `Microsoft YaHei`（可传 `font`）。**PowerPoint 与 WPS 读同一份 OOXML，但渲染引擎不同（字体回退/断行/几何），不保证像素级一致**；最终在装有目标软件的机器上目视确认。WPS 无公开 CLI，不做自动化。
- 本机若没装 PowerPoint/WPS，不影响上述 OOXML 工具。

## 6. 图片加工：`office_image`

`op` + `spec`（相对路径相对 outputDir）：
- `heic2jpg {input, output, maxWidth?}`（iPhone HEIC，需 pillow-heif）
- `trim {input, output, threshold?, pad?}` 去白边
- `crop {input, output, box:[x0,y0,x1,y1]}`
- `resize {input, output, width}`
- `stack {inputs:[...], output, width?, gap?, bg?, direction?: v|h}` 多图拼长图
- `html2png {html: 文件或 HTML 文本, output, width?, height?, scale?}`（用本机 Edge 无头截图；做无水印表格/看板图用）

## 7. 高级本地编辑：`office_officecli`

`office_officecli {args:[...]}` 在 WSL（默认发行版 `claude`）里调用 **OfficeCLI**（原生 OpenXML，docx/xlsx/pptx 通用）：
- 例：`{args:["--version"]}`、`{args:["help"]}`、`{args:["validate","/mnt/c/vibefiles/x/x.pptx"]}`
- 路径必须是 WSL 形式 `/mnt/c/...`；`office_build` 已覆盖 Markdown→三格式的常见需求，OfficeCLI 用于**模板合并、复杂原生元素、校验、改样式**等。
- 如缺 OfficeCLI：在 WSL 内 `curl -fsSL https://d.officecli.ai/install.sh | bash`；缺 libicu 可 `export DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1`。

## 8. 交付前清单（按顺序）

1. `office_build` 成功，四件套齐全（或按需选格式）；确认 `files` 路径存在。
2. `.pptx` 跑 `office_layout_report`；有 `out_of_bounds`/`overlaps`/`tiny` 逐条看（误报可忽略，真实越界就改）。
3. `.html` 双击浏览器打开确认版式（默认用系统浏览器）。
4. 需要线上：按 §3 发布，拿到反馈的线上链接后才提交给用户；妙搭链接要提醒到妙搭后台设可用范围。
5. 交付物统一在 `C:\vibefiles\<项目>\`，过程文件留在工作目录；回复里给绝对路径链接并说清“看哪个文件”。

## 9. 反面模式（不要做）

- 不要用 http(s) 外链图片塞进飞书 Slides；不要用自动编号；不要在中文与英文/数字之间加空格；不要把 `<content>` 的字号留给默认值。
- 不要把“飞书回读成功”当成写回成功；写后用 `xml_get` 或 `export_pptx` 回读核对页数/标题。
- 不要在 PPT 里堆 6pt 小字；空间不够就删字或换页，大字版用统一 ×1.25。
- 不要手工改 `.pptx` 的 XML zip；用 python-pptx / OfficeCLI / 本插件工具。
- 不要把个人成品写进 `C:\dsh\dw-plugin` 仓库（只放通用代码与文档）；产物落 `C:\vibefiles`。
- 不要捏造调研数据：报告类任务先加载 `research` 技能按它的流程取证与引用。
