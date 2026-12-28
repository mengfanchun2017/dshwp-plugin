# dsh-pptx · Mpptx

> 文档分工：本文件回答**怎么用**；[BOOTSTRAP.md](BOOTSTRAP.md) 回答**怎么安装、验证、排错**；[ADR.md](ADR.md) 回答**为什么这样做、代价是什么**；[docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md) 是**产出能力整合调研与建议**（为什么是这些插件、Office/WPS 兼容、WSL f* 技能盘点）。

| 文档 | 回答什么 | 什么时候看 |
|---|---|---|
| README.md（本文件） | 能力、工具、样式预设、输出约定 | 日常使用前 |
| [BOOTSTRAP.md](BOOTSTRAP.md) | 前置安装、验证、更新通道、排错 | 换机器、首次用、出问题时 |
| [ADR.md](ADR.md) | 关键决策、已否决方案、反面代价 | 改代码前 |
| [docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md) | 调研结论、插件划分建议、Office/WPS 兼容 | 规划产出能力时 |

版本 **0.1.0**（2026-12-28）· Windows · DSH `0.4.0` · `desktop` profile · 仅宿主半（8 个工具，无浏览器面板）

---

## 它做什么

把一次真实竞聘 PPT（9 页、飞书 Slides + 本地 PPTX 双版本、反复 7 轮修改）里沉淀出来的确定性能力，做成可复用插件：

1. **前置体检** `pptx_doctor`：Python / Pillow / python-pptx / pillow-heif、lark-cli 与账户目录、WSL OfficeCLI、PowerPoint/WPS、输出目录。缺什么就给安装命令；必装只有 Python 三件套与可写目录。
2. **样式选择** `pptx_style_list`：7 套配色主题 + 3 档字号阶梯（standard / large ×1.25 / projection ×1.4）+ 版式硬约束。
3. **SML 静态检查** `pptx_lint_sml`：越界、字号过小、`<content>` 缺 fontSize、外链图片、中英文间多余空格、自动编号列表（飞书回读易全显示成 1.）、编号未零填充/不连续。
4. **本地 PPTX 质检** `pptx_layout_report`：页数、形状/图片/字符、越界、文本框/图片重叠、字体字号分布、<9pt 小字、每个 run 是否显式 `a:ea`（PowerPoint/WPS 字体回退风险）。
5. **兼容字体归一化** `pptx_normalize_fonts`：把全部 run 的 `a:latin/a:ea/a:cs` 统一成指定字体（默认 Microsoft YaHei），输出新文件不覆盖输入。
6. **图片加工** `pptx_image`：HEIC→JPG、trim 去白边、crop、resize、多图 stack 拼长图、HTML→PNG（Edge headless，用来做无水印表格截图）。
7. **飞书 Slides 桥** `pptx_feishu_slides`：xml_get / slide_update / slide_add / media_upload / export_pptx / doc_fetch（走 `lark-cli`）。
8. **OfficeCLI 桥** `pptx_officecli`：在 WSL 里执行 `officecli`（原生 OpenXML，创建/查询/编辑 docx/xlsx/pptx）。

**它不做什么**：不替代渲染后的人工/视觉检查（文字是否真的溢出要看渲染图）；不做 WPS 自动化（WPS 无公开 CLI）；不存凭据；不把个人文件写进插件目录。

## 输出目录约定（重要）

**个人产物默认落在 `C:\dsh-file\`**（config `outputDir` 可改），插件仓库里只放通用代码/文档/测试。

```
C:\dsh-file\                          ← 默认 outputDir（所有工具的相对路径基准）
  <项目名>\        ← 本插件诞生时那一单的真实产物
    工作过程\                         ← 原 dw-plugin\lark-work 全部搬出
    交付文件\                         ← 内容版.pptx / 大字版.pptx
```

建议每次新任务在 `C:\dsh-file\<项目名>\` 下用 `工作过程\` 与 `交付\` 两个子目录；不要把 `lark-work/` 再建回仓库。

## 配置（`cordis.patch.yml` 的 `config:`，全部可选）

| key | 默认 | 说明 |
|---|---|---|
| `outputDir` | `C:\dsh-file` | 个人产物根目录；工具相对路径都相对它解析 |
| `pythonPath` | 自动探测 DSH 运行时 Python → `python` | 也可用环境变量 `DSH_PPTX_PYTHON` |
| `larkCliPath` | 自动找同仓库 `dsh-larkcli\lark-cli-win\lark-cli.exe` → `lark-cli` | 也可用 `DSH_PPTX_LARK_CLI` |
| `larkConfigDir` | 空（lark-cli 默认） | 多账户时指向 `C:\dsh\data-larkcli\accounts\<账户>` |
| `wslDistro` | `claude` | OfficeCLI 所在的 WSL 发行版 |

## 工具速查

| 工具 | 用途 | 关键参数 |
|---|---|---|
| `pptx_doctor` | 前置条件体检 + 安装提示 | 无 |
| `pptx_style_list` | 主题/字号/规则清单 | `include: all\|themes\|typography\|rules` |
| `pptx_lint_sml` | SML 版式 lint | `path` 或 `xml`；`warnFont` / `minFont` |
| `pptx_layout_report` | 本地 PPTX 只读质检 | `path`；`maxOverlap`（默认 0.35） |
| `pptx_normalize_fonts` | 字体归一（PowerPoint/WPS 一致） | `path`；`out?` `font?` |
| `pptx_image` | 图片加工 | `op` + `spec`（见下） |
| `pptx_feishu_slides` | 飞书 Slides/Docs 桥 | `action` + 各动作参数 |
| `pptx_officecli` | WSL OfficeCLI | `args: string[]` |

`pptx_image` 的 op：

- `info {input}`
- `trim {input, output, threshold?=248, pad?=16}`
- `crop {input, output, box:[x0,y0,x1,y1]}`
- `resize {input, output, width}`
- `heic2jpg {input, output, maxWidth?}`
- `stack {inputs:[...], output, width?, gap?, bg?, direction?: v|h}`
- `html2png {html: 文件路径或 HTML 文本, output, width?, height?, scale?}`

## 样式预设

`pptx_style_list` 会返回完整色值；设计取向（来自原稿与 fpptx 的 6 主题）：

| 主题 | 主色 | 适合 |
|---|---|---|
| `navy`（默认，原稿风） | `rgba(31,78,121,1)` | 体制内汇报、竞聘、复盘（浅灰蓝卡片 `rgba(247,249,252,1)` + 亮蓝高亮 `rgba(232,240,254,1)`） |
| `midnight-executive` | `rgba(30,39,97,1)` | 金融、高管报告 |
| `coral-energy` | `rgba(249,97,103,1)` | 产品发布、营销 |
| `forest-moss` | `rgba(44,95,45,1)` | 可持续、ESG |
| `charcoal-minimal` | `rgba(54,69,79,1)` | 极简企业风 |
| `ocean-gradient` | `rgba(6,90,130,1)` | 科技、数据 |
| `academic-navy` | `rgba(30,58,95,1)` | 学术、备考 |

字号阶梯：`standard`（标题 22 / 正文 8 / 脚注 6.6）、`large`（×1.25：27.5 / 10 / 8.25）、`projection`（×1.4）。

**硬规则**（lint 会查）：

- 标题 ≥ 22pt（大字版按阶梯）；`<content>` 必须显式 `fontSize`，不靠服务端默认值。
- 中英文/数字之间不加 ASCII 空格（全角空格 `　` 用于分隔标题与数字）；一个文本块内的手写编号用 `01. 02. … 10.` 零填充；不要用 `list="number"` / `<ol>`（回读后会全部显示为 1.）。
- 图片只写 `file_token` 或 `@./相对路径`（由 `+create/+add-slide/+update-slide` 自动上传）；不写 http(s) 外链。
- 同一 deck 只用一套主题；全页同一基色；卡片高亮只用一种浅蓝。

## SML 构建（给写页面的 Agent 用）

`lib/sml.js` 是纯函数模块（`node:fs` 不需要），可直接 `import`：

```js
import * as S from './dsh-pptx/lib/sml.js'
let s = S.header('岗位理解　把规划与架构要求落进项目', 6, { tag: '03岗位与思路' })
s += S.card(39.6, 122, 424, 118)
s += S.shapeText(49, 128, 405, 16, [S.para([{ text: '01　', color: S.C.blue, bold: true }, { text: '关口｜先评审后实施', bold: true }], { fs: 10.2 })], { fs: 10.2, color: S.C.blue, line: 1.2 })
s += S.img(694, 150, 226, 116, '@./img/cover.jpg')
const xml = S.wrapSlide(s, { note: '演讲者备注' })
```

导出/大字版：`S.scaleFontSizes(xml, 1.25)`。

生成后先 `pptx_lint_sml`，再用 `pptx_feishu_slides slide_update` 写回；本地 `export_pptx` 后用 `pptx_layout_report` 复核。

## 与其它能力的关系

- **飞书在线文稿/报告**：用 `pptx_feishu_slides doc_fetch` 读；写文档继续用 `dsh-larkcli`（`lark_call`）或 WSL 的 `ffeishu/fdocx` 技能；本插件不重复其写入接口。
- **本地 Office 文件的从零生成与复杂编辑**：交给 `pptx_officecli`（OfficeCLI，原生 OpenXML，docx/xlsx/pptx 都行）。
- **调研报告**：WSL `claude` 发行版里的 `fresmethod → fsearch → forch-report / fstander-report` 写作方法论（详见调研文档），不属本插件。
- **视频/网页**：`C:\dsh\dw-video`（文稿→HTML 演示→视频）与 `dsh-site` / `site` 静态页，仍是独立工作区，不建议合并进 dsh-pptx。

## 已知边界

- `pptx_layout_report` 的 overlap 只比较“文本框 vs 文本框 / 图片”，卡片底座（非文本框 AutoShape）不参与；装饰性出血图形会被报越界（有意的，需人判断）。
- PowerPoint 与 WPS 读取同一 OOXML，但字体回退、行高断行、连接线几何渲染不完全相同；本插件保证显式字体与基础质检，不保证像素级一致（详见调研文档 §3）。
- 没有浏览器面板；没有提交/推送远程；不改 DSH 配置。
