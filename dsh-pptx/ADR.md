# dsh-pptx · ADR（为什么这样做、代价是什么）

> 决策记录。结论 → 理由 → **反面代价** → 已否决的替代方案。改代码前先看这里；日常用法看 [README.md](README.md)，安装排错看 [BOOTSTRAP.md](BOOTSTRAP.md)，调研数据看 [docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md)。

| 文档 | 回答什么 | 什么时候看 |
|---|---|---|
| [README.md](README.md) | 怎么用、样式、输出目录 | 使用前 |
| [BOOTSTRAP.md](BOOTSTRAP.md) | 安装、验证、排错 | 换机器/升级/出问题时 |
| ADR.md（本文件） | 关键决策、代价、被否决的方案 | 改代码前 |
| [docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md) | 产出能力整合调研与建议 | 规划时 |

日期：2026-12-28 · 版本 0.1.0（首版）· 目标机：Windows 桌面 DSH 0.4.0

---

## ADR-001 把 PPT 生产过程沉淀为独立插件 `dsh-pptx`（显示名 Mpptx），而不是继续每次临时写脚本

**结论**：建 `C:\dsh\dw-plugin\dsh-pptx`，宿主半注册 8 个工具；从 `lark-work/` 抽出可复用代码（SML 构建助手、lint 规则、配色/字号阶梯、PPTX 质检与字体归一化、图片加工、lark-cli/OfficeCLI 桥、doctor）。

**理由**：这次 9 页竞聘 PPT 的 7 轮修改里，重复出现的是**同一类机械劳动**：整页 SML 读写（`lark-cli slides +update-slide`）、`@本地路径` 上传、`html→png` 无水印表格、`heic→jpg`、长截图拼接、字号整体 ×1.25 生成大字版、字体不统一、编号 1./10. 对齐、中英文间空格、坐标越界/重叠排查。这些是确定性规则，靠每次让模型重写既慢又容易回归；抽成工具和规则模块后，新会话只要调 `pptx_doctor → style_list → lint_sml → feishu_slides → layout_report` 就能复用，不依赖某个会话的上下文。

**反面代价**：工具是静态规则，不理解“这句话好不好”“这个版式美不美”；lint 只能拦已知坑（越界/小字/空格/编号/外链图），不替代渲染后的目视检查。多维护一套代码与文档、插件首次安装需重启 DSH。`sml.js` 助手只覆盖这次用到的 shape/text/img/card/line/header/tag，遇到 table/chart/group 等 SML 新元素仍需手写 XML。OfficeCLI 依赖 WSL 与网络安装，换机器可能需重装。

**已否决的替代方案**：
- *不抽插件，继续每次让 Agent 现写脚本*：每次从零写 300+ 行、规则靠记忆（这次就出现“编号全变 1.”“AI 前后空格”“象限圆点上沿没居中”等返工），不可接受。
- *做成一个“万能 Office 产出”大插件把调研/视频/网页都塞进来*：职责混杂、依赖成倍（视频要 ffmpeg/hyperframes，网页要 wrangler/Cloudflare），任何一个需求变更都牵动整包；见 ADR-005。

## ADR-002 只做宿主半（无浏览器设置面板）

**结论**：不写 `lib/client.js`，`exports` 不导出 `./client`/`./dsh.client`；所有能力经 8 个工具调用，样式/前置状态用工具返回值（JSON）呈现。

**理由**：本插件的使用场景是 Agent 在制作 PPT 过程中反复调用工具，不是用户手动点按钮；`dsh-mailhub` 的客户端是为了录入授权码和管理账号，这里没有此类交互。少一个 bundle 就少一份 hooks/注入/构建回归成本和 `dsh-client-hmr` 的坑。

**反面代价**：在“设置 → 插件”里看不到 `Mpptx` 的专属面板；用户不能直观看到 doctor 状态或主题色卡，只能通过会话里的工具结果。若要让非技术用户直接看状态，需要后补一个只读面板（读同一份 doctor/style 数据）。

**已否决**：*照搬 mailhub 的 React 面板*——维护量大、当前无交互需求；*只写面板不写工具*——不能解决制作流程里的自动化。

## ADR-003 个人产物默认落到 `C:\dsh-file\`，插件仓库只放通用件

**结论**：新增 `outputDir` 配置（默认 `C:\dsh-file`）；本次 `lark-work/`（约 92 个过程脚本/截图/中间产物）与两个成品 `.pptx` 全部移到 `C:\dsh-file\<项目名>\{工作过程,交付文件}\`，仓库 `dw-plugin` 里删除 `lark-work/` 与根目录成品 pptx；插件测试/文档不引用任何个人路径。

**理由**：仓库要能对外（同事/插件市场）分发，里面混入竞聘姓名、公司内部数据、个人截图与 10MB 级中间件既泄露隐私又让仓库膨胀；用户也明确要求“Plugin 里应该只有公共的东西”。`lark-work` 里每轮产生的脚本有几十个一次性 `patch_*.py`/`check_*.py`，可复用的逻辑已经重写进插件的 `lib/sml.js`、`lib/style.js`、`py/*.py`。

**反面代价**：迁移后旧会话里写的 `lark-work/...` 相对路径不再有效（历史里的命令仅作记录）；`C:\dsh-file` 成为新的“个人数据根”，跨机同步不在本插件职责内（仍归 dsh-synchub 等）。若用户以后把 outputDir 改到别处，本次已交付的 pptx 不会自动跟随。

**已否决**：*放到 `C:\dsh\data-pptx`*（全局 AGENTS 里的 `data-<技能>` 约定）——用户明确点名要 C 盘根下建 DSH file 目录；命名取 `C:\dsh-file`（无空格、ASCII，避免脚本/路径空格问题），实际写文件时再按项目分子目录。

## ADR-004 Office/WPS 兼容性：在 OOXML 层做「显式字体 + 质检」，不做 WPS 自动化

**结论**：
1. 字体：`pptx_normalize_fonts` 给所有 run 写 `a:latin/a:ea/a:cs = Microsoft YaHei`（默认），保留字号；`pptx_layout_report` 检查是否有缺 `a:ea` 的 rPr。
2. 质检：越界、文本框/图片重叠、字号分布、<9pt 小字数量、页数/图片数。
3. 不尝试调用 WPS：WPS 无公开命令行/无头接口；本机未装 WPS。
4. 结论：PowerPoint 与 WPS **读同一个 .pptx 的 OOXML 内容相同**，但两边渲染引擎独立，字体回退、行高断行、Connector 几何可能有差异，**不能承诺像素级一致**；能做的是把最容易造成差异的因素（继承主题字体、自动编号、缺失东亚字体、过小字号）消掉，并要求最终在目标软件里目视确认。

**理由**：这次导出的 PPTX 实测：414 个 run 全部 `Microsoft YaHei`，且每块 rPr 同时有 `a:latin/a:ea/a:cs/a:sym`（飞书/OfficeCLI 生成端已较规范），但仍有 51 个 run <9pt（内容版历史遗留），以及装饰性出血图形被几何 QA 报越界——说明“生成端 + 质检端”比“事后换字体”更有效。OfficeCLI 直接操作 OpenXML，不依赖 Office/WPS 进程，所以 WPS 未装也可编辑 docx/xlsx/pptx；本地只读检查用 python-pptx/zip，不依赖任何 Office。

**反面代价**：没有真实 WPS 打开验证的自动化（只能人看）；字体归一化会把有意混排的其它字体（如标题用衬线）统一成一个字体，需要时传 `font` 或跳过；`pptx_layout_report` 只比较文本框与图片，卡片底座不算重叠，装饰性溢出会误报，需要人判断。

**已否决**：
- *用 WPS COM/命令行自动改*——查无公开 CLI，Windows COM 亦不如 Office 稳定；投入产出不划算。
- *只靠 PowerPoint 检查*——本机虽有 PowerPoint，但无头调用 COM 慢且易挂起；python-pptx 静态检查秒级、可回归。
- *转成 PDF 比较像素*——需装 LibreOffice/Office 导出 PDF，依赖重；并且两边差异本就存在，像素比对只会报噪声。

## ADR-005 暂不为调研报告/视频/网页另起插件；先把公共件放进 dsh-pptx，下一阶段按需抽 `dsh-office` / `dsh-research`

**结论**：本轮只交付 `dsh-pptx` 一个插件。调研报告、视频、网页能力维持现有载体：WSL `claude` 的 `f*` 技能（`fpptx/fdocx/fxlsx/fpdf/fresmethod/fsearch/forch-report/fstander-report/fdiagram/ffeishu/fcore`）+ `C:\dsh\dw-video` 工作区 + `dsh-site/site`；建议下一步优先抽 `dsh-office`（OfficeCLI 的 doctor/CLI 包装 + fdocx/fxlsx 规范），报告类等有稳定复用场景再抽 `dsh-research`。

**理由**：调研/报告/视频的“方法”很大程度是**提示与范式**（fstander-report 的 4 套模板、fresmethod 的 4 个研究维度、fsearch 的语言路由），不是确定性代码；硬塞进插件会变成把 SKILL.md 复制一遍，还要重复维护 WSL 技能与 DSH 技能两套。视频（dw-video）与静态站（dsh-site/site）已有 10+ 个文件和独立工程链，合并会让本插件失去“小而确定”的边界。OfficeCLI 桥已经在本插件里，`docx/xlsx/pptx` 通用编辑随时可用；抽出 `dsh-office` 的触发条件 = 用户不止做 PPT 而且需要频繁编辑 docx/xlsx。

**反面代价**：跨“调研报告→PPT→视频/网页”的一条龙仍需 Agent 在多个载体间切换；WSL `.claude/skills` 是 symlink 到 `/home/francis/git/skill/plugins/...`，依赖该 WSL 环境，非本机要另装。详见 `docs/RESEARCH-20261228.md` §6。

**已否决**：*把 WSL 的 f* 技能搬成 DSH 技能/插件*——已存在且持续演进（Claude Code 在使用），搬过来会分叉；*一个插件管所有产出*——见 ADR-001。
