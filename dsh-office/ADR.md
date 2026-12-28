# dsh-office · ADR（为什么这样做、代价是什么）

> 决策记录。结论 → 理由 → **反面代价** → 已否决的替代方案。改代码前先看这里；日常用法看 [README.md](README.md)，安装排错看 [BOOTSTRAP.md](BOOTSTRAP.md)，调研数据看 [docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md)。

| 文档 | 回答什么 | 什么时候看 |
|---|---|---|
| [README.md](README.md) | 怎么用、能力矩阵、输出目录 | 使用前 |
| [BOOTSTRAP.md](BOOTSTRAP.md) | 安装、验证、排错 | 换机器/升级/出问题时 |
| ADR.md（本文件） | 关键决策、代价、被否决的方案 | 改代码前 |
| [docs/RESEARCH-20261228.md](docs/RESEARCH-20261228.md) | 产出能力整合调研与建议 | 规划时 |

版本 0.2.0（2026-12-28；同日由 `dsh-pptx` 0.1.0 更名扩围）· 目标机：Windows 桌面 DSH 0.4.0

---

## ADR-001 把 PPT 生产过程沉淀为独立插件（0.1.0 `dsh-pptx`）——仍成立，已被 ADR-006 更名扩围

**结论**：把竞聘 PPT 7 轮修改里重复出现的机械劳动抽成可复用代码（SML 构建/lint、主题字号、PPTX 质检与字体归一化、图片加工、lark-cli/OfficeCLI 桥、doctor），而不是每次让 Agent 现写脚本。

**理由**：整页 SML 读写、上传、html→png、字体回退、编号对齐、中英文空格、越界/重叠排查是确定性规则；抽成工具后新会话一条命令链即可复用，不依赖会话上下文。

**反面代价**：静态规则不理解内容好坏与版面美丑；只拦已知坑，不替代渲染后目视检查。`sml.js` 只覆盖本单用过的 shape/text/img/card/line/header/tag，table/chart/group 等新元素仍需手写 XML。多维护一套代码与文档；新增 bundle 需重启 DSH。

**已否决**：*继续每次现写脚本*（每次 300+ 行、规则靠记忆、反复返工）；*把调研/视频/网页都塞进一个万能产出插件*（职责混杂、依赖成倍：视频要 ffmpeg，网页要 wrangler/Cloudflare）。

## ADR-002 单页资源本地落盘，过程文件迁出插件仓库

**结论**：`outputDir` 配置化，个人成品/过程文件不写进 `dw-plugin` 仓库；插件目录只放通用代码、文档、测试。

**理由**：仓库要能提交、分享、测试；个人名字与项目产物不能混进代码。过程文件放 `工作过程\`，成品放项目目录，仍可追溯。

**反面代价**：多一个目录约定要记；换机器要先把 outputDir 配对。`office_publish(html)` 需要 staging 目录（妙搭要求入口文件名为 `index.html`），所以会有 `.office-publish\` 临时目录。

**已否决**：*成品直接写仓库根*（污染 git、个人数据入库、测试要清理）；*全部写系统临时目录*（用户找不到成果）。

## ADR-003 调研方法论做成**技能**而不是插件代码

**结论**：把 WSL `claude` 的 `fresmethod`（四维判断 + 框架）与 `fstander-report`（4 套模板、判断主线底稿、数据三级分级 + 引用纪律）提取成用户级 DSH 技能 `~/.dsh/skills/research/SKILL.md`；搜索复用 DSH 自带 `web_search / multi_search / research`，不重造 `fsearch`。

**理由**：调研是“判断与写作方法论”，核心是提示词流程而非确定性 API 调用，适合按需加载的 SKILL；DSH 已有搜索与网页抓取工具。保留在 WSL 原处会与 Claude Code 双份漂移，所以提取一份 DSH 原生版。

**反面代价**：两处（WSL 原技能与 DSH 技能）可能各自演进、手工同步；DSH 版不含 Tavily 多引擎额度调度与 `fsearch` 的语言路由细节，检索广度依赖本会话可用引擎。

**已否决**：*做成 dsh-research 插件*（没有确定性工具可包，只是提示词，插件化收益低）；*直接让 WSL 技能给 DSH 用*（跨发行版、依赖 WSL 常驻）。

## ADR-004 视频 / 网页工程不并入本插件

**结论**：`C:\dsh\dw-video`（文稿→HTML→视频）与 `dsh-site`/`site`（静态站）保持独立工作区；本插件只管办公交付物。

**理由**：各自有独立工程链与依赖；合并会让本插件失去“小而确定”的边界。需要时由 Agent 在载体间切换：调研（research 技能）→ 成稿（Markdown）→ `office_build`/`office_publish`。

**反面代价**：一条龙要切几下；`dsh-site` 不是 DSH 工作区，找“工作区”时找不到，需要单独说明。

**已否决**：*一个插件管所有产出*（见 ADR-001）。

## ADR-005 妙搭 HTML 发布走 `apps +create(html)` → `html-publish` → 轮询 `release-get`；不做 CLI 授权

**结论**：`office_publish(kind:"html")` 用 lark-cli 的妙搭命令发布：无 `app_id` 先建 `html` 应用，再把成品暂存为 `index.html` 调 `apps +html-publish`，轮询 `apps +release-get` 到 `finished` 取 `online_url`。`access_scope` 只是尝试，失败记 `warnings`。

**理由**：实测（2026-12-28）这条路能拿到可分享链接 `https://<租户>/page/<meta_token>`（creative html 应用开发态=发布态同一链接）；入口要求固定名 `index.html`，自动 staging 避免用户改文件名；同 `app_id` 重发时链接不变，适合持续更新。创意模式应用的可用范围 API 返回 40002，CLI 无法设置同事权限，必须后台点。

**反面代价**：同事能打开之前需要人到妙搭后台设分享/权限——不是全自动；`.office-publish\` 会留下 staging 目录；页面必须是自包含静态 HTML（无外链脚本/敏感文件会被 CLI 拒绝或发布失败）；应用管理列表 `+list --app-type html` 目前看不到部分创意应用，别用列表判断是否创建成功。

**已否决**：*自己上传到飞书云盘让同事下载 html*（不能直接打开、跳不过授权问题）；*用 full_stack 应用*（发布流程更重，要构建/环境，且用户要的是“发个页面给同事看”）；*调用 `access-scope-set` 重试到成功*（40002 是设计限制，重试无用）。

## ADR-006 更名 `dsh-office`（Moffice）并扩为“一份 Markdown → 本地四格式 + 线上四去向”

**结论**：目录/包名 `dsh-office`，显示名 `Moffice`，版本 0.2.0。工具统一 `office_*` 前缀（10 个），新增 `office_build`（Markdown → md/html/docx/pptx）与 `office_publish`（→ 飞书 Slides / 云文档 / 云盘 / 妙搭）；随插件注册 bundled 技能 `dsh-office`；默认输出目录 `C:\vibefiles`。

**理由**：用户要的是一站式“办公文件”能力，且本地与线上都要覆盖四种格式；继续叫 pptx 名不副实。四种格式各有本机自然形态（pptx/docx/md/html）与飞书自然形态（Slides/云文档/云文档或云盘文件/妙搭页面）。用“一份 Markdown 源”避免四份内容漂移；`office_build` 用纯 Python（python-pptx / python-docx）不依赖 OfficeCLI，换机器门槛低；PPT 复用 v0.1 全部质量工具。

**反面代价**：改名的迁移成本（旧 profile link 需移除重装、旧文档/测试全面改名）；`office_build` 是轻量 Markdown 解析器，复杂版式仍需 SML/OfficeCLI；Markdown 到 PPT 的自动分页是规则式（`##` 一节、约 8 条续页），不能理解语义重要性；四条线上链路依赖 lark-cli 的 user 身份与妙搭权限；HTML 发布的授权半自动。

**已否决**：*保留 `dsh-pptx` 再另建 `dsh-docx`*（用户明确要一个整体插件，且四格式同源生成时拆开反而互相调用）；*只做本地转换不接线上*（用户要看同事点开链接的便利）；*用 OfficeCLI 做全部转换*（要 WSL，Windows 原生 python 库已够）；*保留 `pptx_*` 旧工具名做兼容别名*（v0.1 只装过本机、无外部用户，直接改干净，减少文档/测试双套名）。

## ADR-007 技能随插件走（bundled）vs 用户级技能

**结论**：`dsh-office` 的使用说明放 `skills/dsh-office/SKILL.md`，由插件 `apply` 通过 `ctx.skills.registerProvider` 注册（provider `dsh-office`，source `bundled`）；`research` 是方法类、与插件无关，放用户级 `~/.dsh/skills/research/SKILL.md`。

**理由**：“装了插件就有这个能力”包含模型知道怎么用工具；文档和工具同版本同仓库（能看 diff）。调研方法与工具依赖无关且跨项目常用，放用户级。

**反面代价**：bundled 技能首次注册要重启/新会话生效；`inject` 里 `skills` 是可选服务，缺失时 `try/catch` 降级（工具仍可用，只是模型少了操作指南）；两份技能与 README 有内容重叠，需同步维护。

**已否决**：*只写 README 不注册技能*（模型看不到，要用户每次提醒）；*技能放 DSH 用户目录*（插件不自洽，换机器漏带）；*由插件 apply 时自动往 `~/.dsh/skills` 写文件*（改本机全局状态、卸载不清理）。

## ADR-008 默认输出根目录用 `C:\vibefiles`（环境变量名保留 `DSH_PPTX_*` 兼容）

**结论**：`outputDir` 默认 `C:\vibefiles`；用户口述的 `C:\WebFiles` 在本机不存在，而全局 `~/.dsh/AGENTS.md` 已明确“最终交付物统一放 `C:\vibefiles\`”，以全局规则为准并告知用户；旧 `C:\dshfiles` 里 0.1 阶段迁出的竞聘项目一并搬到 `C:\vibefiles\<项目名>\`。环境变量沿用 `DSH_PPTX_OUTPUT_DIR/PYTHON/LARK_CLI` 以免破坏旧配置，文档写清。

**理由**：成品要放用户能直接看到、且与插件仓库分离的位置；全局规则是最新决策。保持 env 名字兼容减少一次迁移成本（旧 profile 若设过仍生效）。

**反面代价**：env 名字带 `pptx` 与插件新名不一致，看着费解；需要文档解释。如果用户之后真建 `C:\WebFiles` 并坚持用它，只改 config `outputDir` 即可（或脚本移目录）。

**已否决**：*照字面建 `C:\WebFiles`*（与刚定的全局规则冲突，会多一个并行的成品根）；*把产物放回仓库*（见 ADR-002）；*同时支持两个默认根*（成品散两处更难找）。

## ADR-009 「线上 Markdown」两种形态都保留：飞书云文档（默认）与云盘 .md 文件（可选）

**结论**：`office_publish(kind:"md")` 缺省 `docs +create --doc-format markdown`（得到可在飞书里直接阅读/评论的云文档）；`as_drive_file:true` 则 `drive +upload` 放云盘原样 `.md`。

**理由**：用户要“线上 Markdown 文件”，飞书里最常用的是云文档形态（打开即可看，无需下载）；但有些场景要保留原始 `.md` 文件给工具/仓库读取。两个分支均已实测成功：云文档 `Paz6daO0mo…`；云盘 .md 原件 `https://hv5zjf4j8yb.feishu.cn/file/CzGwbGF71o6z1LxsZigcyFIanSe`。

**反面代价**：两个分支语义要选对，参数选错会得到不同形态；云文档导入会把 Markdown 转成飞书块，回导出的 Markdown 不保证与源逐字节一致。

**已否决**：*只做云文档*（保留不了 `.md` 原件）；*只做云盘上传*（同事不能直接在线读/评）。

## 待评估 / 未做

1. 是否给 `dsh-office` 做一个只读设置面板（doctor 状态、主题色卡、最近发布记录）？当前无浏览器半，只有工具。
2. `office_build` 是否要支持自定义 PPT 模板（.pptx 模板页）与图表/图片页？当前只有文字+列表+表格。
3. `research` 技能与 WSL 原版的同步机制（目前手工提取一次）。
4. 线上发布是否要支持指定文件夹/知识库父节点（已支持 `folder_token`，但 `docs +create` 的 `parent-token` 未暴露成工具参数）。
