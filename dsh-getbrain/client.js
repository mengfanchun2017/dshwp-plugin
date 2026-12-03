/**
 * dsh-getbrain —— 浏览器半区（Client 插件）
 *
 * 在 DSH「设置」里注册一个**顶层侧边栏分区 Mgetbrain**（settings.section），
 * 分区内是一个表单，直接读写本插件行的 Config（命名空间 = patch row id "getnote"）。
 * 这样 API Key / Client ID / dataDir / media.images / minInterval 都能在设置里改，
 * 不用去翻文件、也不用找插件行的「配置」按钮。
 *
 * 机制（依据 DSH 0.2.x 源码）：
 *  - Host 的 dsh-settings 只把 Config 里 `.volatile()` 的字段投影成可编辑表单；
 *    本包 index.js 已把全部字段标为 volatile，并把 apiKey/clientId 标 role('secret')。
 *  - 命名空间 = cordis.patch.yml 里 insert 的 id，即 "getnote"。
 *  - `configForms.get('getnote')` 提供 getSnapshot()/subscribe()/set()/unset()/mutate()。
 *  - `settings.section` 是设置侧边栏的顶层分区槽（general/plugins 都注册在这里）。
 *
 * 约束：不 import @deepseek-ai/dsh-client-ui-primitives（官方 UI 规则），
 * 只用 react + 主题 CSS 变量手写控件；文案走 ctx.locale。
 */

const NS = 'getnote.settings'

// configForms 的命名空间 = profile entry id。
//
// 实测结论（2026-11-10，拿 Host 侧 settings.describe() 真数据验证）：
//     ns = "getnote"        ← 不带 include: 前缀，这是对的
//     entryId = "include:getnote"（plugin_manager 里显示的那个，不是命名空间）
// 全部 27 个条目的 ns 都不带前缀：session-log-deepseek / better-sidebar / getnote ……
//
// 但真正的故障根因不在命名空间，而在 Config 为 undefined：
// schemastery 只按 DSH_PROFILE_DIR 定位，而 Host 进程里根本没这个环境变量
// （只有 DSH_CLIENT_VERSION / ELECTRON_RUN_AS_NODE），导致 z=null →
// ConfigShape=undefined → settings.describe() 直接跳过本行 →
// 面板除凭据框外全部禁用（凭据框走 remote.credentials，是另一条路）。
// 已在 index.js 改为多锚点探测（process.cwd() 是可靠锚点）。
//
// 这里保留候选式探测：万一以后 DSH 改前缀，也不用再改一次。
const FORM_NS_CANDIDATES = ['getnote', 'include:getnote']

/** 逐个候选试探，拿到第一个真的 status='ready' 的表单控制器。
 *  两个都不中时回退到第一个候选（让面板显示“不可用”而不是崩掉）。 */
function pickForm(configForms) {
  const list = FORM_NS_CANDIDATES.map((ns) => configForms.get(ns))
  const hit = list.find((f) => {
    try { const s = f && f.getSnapshot && f.getSnapshot(); return s && s.status === 'ready' }
    catch { return false }
  })
  return hit || list[0]
}

/**
 * 写剪贴板，失败则退回「选中文字 + 明说」。
 *
 * 为何不静默失败：用户按一下没反应会以为已经复制了，粘出来是旧内容也不知道。
 * 所以回退路径必须 alert 明说「只是选中了，没进剪贴板」。
 *
 * @returns {Promise<boolean>} true = 真写进了剪贴板
 */
async function copyTextRaw(text, fallbackMsg) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      window.alert(fallbackMsg || '已选中，请按 Ctrl+C 复制（浏览器拒绝了直接写剪贴板）')
      document.body.removeChild(ta)
    } catch { /* 最后放弃，但不能崩 */ }
    return false
  }
}

// 设置页顶部「当前版本」：与 package.json 保持同步（改版本号时两处一起改）。
const VER = '2.22.0'
const VER_DATE = '2026-12-03'

// 合并一次最多几条。必须与 gn.py 的 MAX_MERGE_IDS 一致。
// 两处不同步的后果是：界面允许点、后端一跑就拒（或反之：界面白白置灰）。
// 实测单本电子书最多 130 条划线，所以这个数不能低于 130。
const MERGE_MAX = 200

const zh = {
  nav: 'Mgetbrain',
  // 左侧边栏图标的名字（sidebar.panellist 的 label）
  panelName: 'Mgetbrain',
  cgTitle: '按课程整理',
  cgSub: '按「每讲」把同一讲的划线聚成一篇；旧划线移入待清理',
  cgRefresh: '重新扫描',
  cgLoading: '正在本地聚合（不联网，扫 4000+ 个文件头）…',
  cgFail: '读取失败：',
  cgStat: '共 {c} 门课程，{n} 条带出处的笔记。点课程展开到书，再展开到讲。',
  cgSearchPh: '搜课程或书名…',
  cgShown: '显示 {a} / {b} 门',
  cgEmpty: '没有匹配的课程。',
  cgActTitle: '生成归档计划',
  cgActHint: '把旧划线移入「待清理」并打「已合并」。只生成计划，不会直接改线上。',
  cgGen: '为当前搜索词生成归档计划',
  cgGenBusy: '正在生成…',
  cgGenWhy: '先在上面搜索框输入课程或书名关键词，避免误操作',
  cgGenNote: '生成后会跳到「执行 / 回退」页，那里干跑与确认',
  cgGenFail: '失败：',
  cgMerge: '合并',
  cgMergeWhy: '把这一讲的划线并成一篇（先干跑）',
  cgMergeFew: '这一讲只有 1 条，不需要合并',
  cgMergeTooBig: '这一讲有 {n} 条，超过单次 {m} 条上限，需要分批',
  pvBack: '← 返回列表',

  segCourseHint: '自动：按平台记录的「同一讲」分组，每讲一个合并按钮。旧笔记不删。',
  segKbHint: '手动：勾选任意笔记（可跨讲）→ 选「移动到」哪个知识库，或在下方合并成一篇。',
  segAiHint: '只读：把选中的笔记打包给 AI 看，不写线上。',
  cgWorking: '正在算这一讲怎么并…',
  cgCancel: '取消',
  cgMerged: '已合并',
  cgPreviewTitle: '预览：{t}',
  cgPreviewBody: '将把 {n} 条划线并成 1 篇，旧笔记不删。',
  cgConfirmMerge: '确认合并（会得到新的 note_id）',
  cgMergedOk: '已合并成一篇，新 note_id：{id}',
  localFirst: '本地优先',
  subtitle: '先在这里看真实层级、改分类，确认后才写线上。',
  // —— 分类调整页 ——
  invTitle: '层级清单',
  invLoading: '正在本地重建层级（不联网，扫 4000+ 个文件头，约 1–3 秒）…',
  invFail: '读取失败：',
  invFailHint: '多半是本地镜像还没下载。先在会话里说「用 getnote_download 全量下载」。',
  invEmpty: '本地镜像还是空的，没有可分类的内容。',
  loadFail: '读取失败：',
  mirrorTitle: '本地镜像现状',
  statTotal: '本地镜像',
  statTotalHint: '篇 Markdown',
  statNoTopic: '未归知识库',
  statNoTag: '无标签',
  statCourses: '可拆专题',
  statCoursesHint: '按量排序',
  biggestTitle: '最该先动手的地方',
  typesTitle: '笔记类型分布',
  dirLabel: '镜像目录：',
  applyGuard: '先干跑预览，确认后才发写请求。',
  invIntro: '平台只有两样扁平的东西：知识库（你建的）和标签（笔记上的），都没有父子层级。界面里的「系列」不是标签的层级，而是本地按「每条笔记的第一个内容标签」分组的结果；「书」「讲」是本地从标题/文章聚合的。得到大脑里的「目录」是另一回事——指笔记内的目次（AI 整理结果的小节）。',
  invDirOnly: '结构口径：知识库（平台·扁平）→ 系列（本地按第一个内容标签分组，唯一）→ 书（本地从标题提取）→ 讲（本地按文章聚合）。',
  invStat: '共 {t} 条笔记，未归知识库 {u} 条，无来源 {s} 条。',
  // —— 顶层分三类（自建库 / 待归类 / 电子书书架）——
  secOwnKb: '我的知识库',
  secOwnKbHint: '{n} 个',
  secOwnKbEmpty: '还没有自建知识库。',
  secUntopiced: '待归类',
  secUntopicedHint: '{n} 条没归库',
  untopicedName: '未归知识库',
  secShelf: '电子书书架',
  secShelfHint: '{n} 个 · 得到自动生成',
  shelfShow: '展开书架（买过的书，共 {n} 个）',
  shelfHide: '收起书架（买过的书）',
  badgeShelf: '书',
  secUnknown: '未区分',
  secUnknownHint: '未拉取 scope 缓存，分不出是库还是书架',
  secUnknownAction: '跑一次 gn.py kb-scopes 就能分清楚。',
  // —— 自动归类页 ——
  autoTitle: '自动归类',
  autoSub: '按作者 / 训练营 / 大课程成批归库，只生成计划',
  autoWhy: '规则一共四条，每条都能解释：① 作者系列（如「万维钢·精英日课6」→ 万维钢）；② 训练营；③ 单目录 ≥ 30 条；④ 其余不动。',
  autoWhy2: '为什么不全自动：零碎目录平均只有 1.7 条笔记，强行归一起只会造出新的垃圾库。',
  autoBuild: '生成归类计划（只算，不写）',
  autoBuilding: '正在生成计划…',
  autoScope: '当前可归类：{n} 条未归库。',
  autoIdle: '点上面的按钮生成计划。生成只是算一遍本地镜像，不联网、不改线上。',
  autoLoading: '正在扫 4000+ 个文件头并按规则分组…',
  autoFail: '生成失败：',
  autoStatGroups: '拟建知识库',
  autoStatGroupsHint: '成规模的组',
  autoStatMove: '将归位',
  autoStatMoveHint: '条笔记',
  autoStatKeep: '不动',
  autoStatKeepHint: '零碎目录，保留原样',
  autoStatActions: '动作数',
  autoStatActionsHint: '干跑后再真写',
  autoGroupsTitle: '会建成这些知识库',
  autoSkipTitle: '不动的（保持原样）',
  autoSkipOne: '其余零碎目录（平均 1.7 条）保持原样，不建库。',
  autoSkipWhy: '这些目录太小（平均 1.7 条），单独建库只会得到一堆空库。想看完整清单点下面的干跑。',
  autoNextTitle: '下一步',
  autoNext: '先干跑：不发任何请求，只把每批 20 条的完整清单打出来。确认无误再回「确认执行」页真写。',
  autoSeeAI: '只想让 AI 帮你想、不想它改分类？那页不写线上。',
  autoGoAI: '打开 AI 动作 →',
  aiSeeAuto: '想一次把未归库的笔记成批归好？那会写线上，去「批量归类」。',
  aiGoAuto: '打开批量归类 →',
  autoDry: '先干跑（不发包）',
  autoRunning: '执行中…',
  // —— AI 动作页 ——
  aiTitle: 'AI 动作',
  aiSub: '发芽 / 审问 / 连线：取素材 + 可改的提示词，结果不自动写回',
  aiHow: '两条路都行：直接填笔记 id；或去「分类调整」勾一个「讲」，回来点「从「分类调整」带入」。',
  aiNoteIdPh: '笔记 id（数字）',
  aiLoadPack: '取素材包',
  aiPacking: '正在取素材…',
  aiPacking2: '正在扫本地镜像找相关上下文…',
  aiPackFail: '取出失败：',
  aiCheckSprout: '查平台发芽',
  aiSproutHas: '平台侧已有发芽内容，已取回。',
  aiSproutNone: '平台侧还没有发芽。要生成，用下面的按钮由 AI 做；或在得到 App 里点发芽。',
  aiPackTitle: '素材包（AI 会看到这些）',
  aiPackCenter: '中心：',
  aiPackSiblings: '同系列：',
  aiPackRelated: '跨系列相关：',
  aiSibTitle: '同系列的讲：',
  aiRelTitle: '跨系列相关（命中词）：',
  aiActsTitle: '动作（每个按钮绑一份提示词）',
  aiPromptLabel: '它会这样问 AI（可在 dataDir/prompts 里改）：',
  aiBuild: '拼好发给 AI 的内容',
  aiBuildHint: '复制后粘到会话里，或直接说「用这个跑一次」',
  aiPayloadTitle: '要发给 AI 的内容',
  aiCopy: '复制',
  aiIdle: '先填一个笔记 id 并点「取素材包」。只有素材包存在时，按钮才会出现。',
  // —— 讲内笔记 / 复制 ID ——
  lecToggleHint: '展开这一讲下的每条笔记，可复制 note_id',
  lecNotesLoading: '正在读这一讲的笔记…',
  lecNotesFail: '读取失败：',
  lecNotesEmpty: '这一讲下没有笔记。',
  copyId: '复制 ID',
  copiedId: '已复制',
  copyFallback: '已选中，请按 Ctrl+C 复制（浏览器拒绝了直接写剪贴板）',
  aiPickFromTree: '从「分类调整」带入选中的讲',
  aiPickHint: '不用手填 ID：去「分类调整」勾一个「讲」，再回来点这里。',
  aiPickNone: '「分类调整」里没有勾选任何东西。',
  aiPickFail: '带入失败：',
  aiPickTitle: '选一条笔记',
  aiPickSub: '这次勾选解析出 {n} 条笔记，点一条填进去。',
  aiPickUse: '用它',
  // —— 导航（一级 4 项：整理 / 归类 / 执行 / 现状）——
  // 为何从 7 项压到 4 项：M3 tabs 明写 5 个以上就挤、Apple tab bar ≤5、
  // Windows Top ≤5，没有一家为 7 背书；中栏最小只有 400px。
  navOrganize: '整理笔记',
  navStatus: '现状与日志',
  // —— 「整理笔记」页内的分段控件 ——
  // 分段控件的语义是「原地换一种看法」，不是「跳到另一个地方」，
  // 所以文案用动宾短语而不是页面名。
  segOrganizeLabel: '整理方式',
  segCourse: '按课程合并',
  segKb: '按知识库',
  segAi: 'AI 帮我想',
  segCourseWhy: '得到课程与电子书的划线：按每一讲合并成一篇',
  segKbWhy: '按知识库 / 系列 / 书逐层展开，可勾选后批量移动或合并',
  segAiWhy: '只读：取素材、给提示词，不写线上',
  segStatusLabel: '查看哪一项',
  segNow: '笔记现状',
  segLog: '执行日志',
  // 旧一级入口的文案已删（navStructure / navAI / navOverview / navLog）：
  // 合并后它们不再是一级入口，留着只会让下一个人以为还能用。
  // 三个入口名已改为 navOrganize / navStatus / seg*。
  navAuto: '批量归类',
  navApply: '执行 / 回退',
  // —— 勾选后直接操作 / 预览 / 拖拽 ——
  selMerge: '合并',
  selMergeHint: '把勾选解析成笔记，带进下面的合并区',
  selDelete: '删除',
  selDelHint: '只处理一条；多条时请只勾一个「讲」',
  selPreview: '预览勾选',
  selPrevHint: '把勾选的层级解析成笔记预览（也可直接点左侧行）',
  mgBrought: '已带入 ',
  mgBroughtUnit: ' 条笔记作为合并源',
  pvClear: '清掉预览',
  pvTitle: '笔记预览（本地镜像）',
  pvHint: '点左侧任意一行（系列 / 书 / 讲）就在这里看它的第一条笔记。勾选是另一回事：勾左侧框=选中，用于合并与移动。',
  pvEmpty: '没有可预览的笔记。',
  rowPrevHint: '点击预览第一条笔记；勾左侧框=选中',
  // —— 标签视图 ——
  tvTitle: '标签整理',
  tvSub: '知识库是扁平的（平台无目录），层级用标签名里的 / 表示',
  tvBack: '← 按知识库',
  tvLoading: '正在本地聚合标签（不联网，扫 4000+ 个文件头）…',
  tvFail: '读取失败：',
  tvStat: '共 {t} 个标签，{n} 条笔记没有标签。分隔符：{sep}',
  tvTagHint: '点这行把标签名填进下方「原标签」',
  tvToggleKids: '展开/收起子标签',
  tvSearchPh: '搜标签名…（可搜全量 {t} 个）',
  tvMinLabel: '至少',
  tvMinUnit: '{n} 条笔记',
  tvAll: '不过滤，全量显示',
  tvShown: '显示 {a} / {b} 个',
  tvNoHit: '没有名字包含「{q}」的标签。',
  tvNoTag: '当前筛选下没有标签，把「至少」调小或勾上全量显示。',
  tvManageTitle: '标签操作',
  tvManageHint: '先在上方展开标签，或直接输入标签名。所有写操作都会先出计划、干跑确认后才执行。',
  tmFrom: '原标签',
  tmFromPh: '如 强基计划',
  tmTo: '新标签',
  tmToPh: '如 学业/强基计划（可用 / 分层）',
  tmRename: '改名/合并',
  tmRenameWhy: '需要同时填原标签和新标签，且两者不同',
  tmAddNow: '只加标签',
  tmAddWhy: '只填新标签，再加原标签或勾选范围',
  tmDeleteAsk: '只删标签',
  tmDelWhy: '填原标签，删掉它（system 类型删不掉）',
  tmCreate: '新建标签',
  tmCreateWhy: '新建 = 新标签名 + 挂靠笔记 id（平台只能给笔记打标来建标签）',
  tmAnchor: '挂靠笔记',
  tmAnchorPh: '填一条笔记 id（建议用自己的草稿）',
  tmAnchorHint: '只需填一次；新建的标签会出现在这条笔记上，可事后删掉',
  tmCreateSkipped: '已存在、已跳过：{list}',
  tmBuilding: '正在生成计划…',
  tmHint: '只填「新标签」= 给选中/原标签的笔记批量加标签；两个都填 = 改名（加新+删旧）。共 {n} 条笔记带标签。',
  tmOk: '计划已生成：',
  tmFail: '失败：',
  tmGoApply: '去「执行·回退」干跑 →',
  // —— AI 建议 ——
  aiAdvTitle: '让 AI 整理这些',
  aiAdvHint: '面板出意图、对话里的 AI 出决策、插件出写操作。先勾选笔记，再生成指令拿给 AI；AI 回的清单粘回来就能生成计划。',
  aiAdvGen: '生成指令（针对勾选的 ',
  aiAdvGenSuffix: ' 项）',
  aiAdvBuilding: '正在解析…',
  aiAdvPh: '点上面「生成指令」得到给 AI 的文本；再把 AI 回的清单粘回这里',
  aiAdvCopy: '复制给 AI',
  aiAdvCopyFail: '已选中，请按 Ctrl+C',
  aiAdvBuild: '用这段清单生成计划',
  aiAdvBuilding2: '正在生成计划…',
  aiAdvPrune: '顺带清掉不在新清单里的旧标签',
  aiAdvOk: '计划已生成（{n} 个动作，覆盖 {m} 条笔记）',
  aiAdvFail: '失败：',
  aiAdvGoApply: '去「执行·回退」干跑 →',
  viewTag: '按标签',
  viewKb: '按知识库',
  iconNote: '一篇笔记（含多条划线）',
  iconNoteLine: '一条笔记',
  pvLoading: '正在读本地镜像…',
  pvFail: '读取失败：',
  pvOpen: '打开原文',
  pvBtn: '预览',
  // —— 场景导航（已合入上面的一行导航）——
  // —— 确认执行页 ——
  applyStepTitle: '三步走完才写线上',
  applyStep1: '① 看清单：下面每一行都是一个真实动作。',
  applyStep2: '② 先干跑：一个请求都不发，只把「会改哪些」打出来。',
  applyStep3: '③ 再真写：按钮要连点两次，写完立刻能撤销。',
  applySourceManual: '手工选择',
  applySourceAuto: '自动归类',
  applyDryCardTitle: '干跑结果（线上未动）',
  applyDryCardHint: '确认清单和这里的结果一致，再点上面的「真写」。',
  applyRealCardTitle: '已写入线上',
  applyRealCardHint: '这次改动已拍快照，可在下面「撤销」里回退。',
  applyFailCardTitle: '失败',
  applyAutoSummaryHint: '这份计划的动作较多，界面只显示摘要；点「干跑」会打印逐批清单。',
  autoGoApply: '去「确认执行」干跑 →',
  autoGoApplyHint: '干跑/真写只在那一页，避免两边都能写、不知道刚点的是哪个。',
  applyEmptyUndoHint: '若刚才已经写过，可直接在下面回退。',
  // —— 撤销区 ——
  undoTitle: '撤销',
  undoSub: '只还原知识库/标签归属，不删笔记',
  undoLoading: '正在读撤销记录…',
  undoFail: '读撤销记录失败：',
  undoNone: '没有可撤销的批次。每次真写前会自动拍一份归属快照，撤销就靠它。',
  // —— 删除区 ——
  pkmTitle: 'AI 能读到什么',
  pkmSub: '只读体检：不调 API、不耗配额',
  pkmLoading: '正在读本地镜像…',
  pkmFail: '读取失败：',
  pkmIdle: '切到本页后会自动读一次。',
  pkmTotal: '笔记',
  pkmTotalHint: '篇',
  pkmOwn: '自己记的',
  pkmTodos: '没合上的待办',
  pkmTodosHint: '条',
  pkmDup: '名字撞 ID',
  pkmDupHint: '组',
  pkmTodoHead: '没合上的待办',
  pkmNoTodo: '没有被结构化的待办。注意这不等于事情都做完了——也可能只是没写进笔记。',
  pkmOwnHead: '自己的记录归到什么',
  pkmUntagged: '还有',
  pkmUntaggedUnit: '篇自己的记录两边都没归。AI 看不到它们属于什么主题。',
  pkmIdsHead: '名字与 ID 是否对得上',
  pkmKindTag: '标签',
  pkmKindKb: '知识库',
  pkmNotesUnit: '篇',
  pkmNoDup: '没发现同名不同 ID。',
  pkmRefresh: '重新体检',
  pkmOverlap: '知识库名与标签名重复',
  pkmOverlapHint: '个（结构性冗余，不一定是错）',
  pkmHint: '这些数字只来自本地镜像。想让 AI 真正读懂某个主题，用 context-pack 取那一条的上下文。',
  mgTitle: '合并笔记',
  mgSub: '拼成一条新笔记；旧的全部保留，不删',
  mgExpand: '展开合并区',
  mgCollapse: '收起',
  mgWarn: '平台没有「合并」接口，只能读旧正文 → 写一条新笔记。因此：① 新笔记是全新 ID，指向旧 ID 的链接会断；② 旧笔记一条不删，删旧请另走上面的删除区。',
  mgUseSel: '用当前勾选作合并源',
  mgSelNeed: '先在上面的树上勾选要合并的笔记（至少 2 条），或手动填 ID',
  mgPicked: '已选',
  mgPickedUnit: '条',
  mgClear: '清空',
  mgIdsLabel: '笔记 ID',
  mgIdsPh: '多个 ID 用逗号或空格分隔（至少 2 个）',
  mgNewTitle: '新笔记标题',
  mgNewTitlePh: '留空则自动起名：合并 N 篇 · 第一篇标题',
  mgAck: '我知道合并会得到一个全新的笔记 ID，旧 ID 的引用会断',
  mgDry: '干跑（只看预览，不写）',
  mgArm: '准备合并…',
  mgReally: '真的合并（建新笔记）',
  mgOk: '完成。',
  mgOkDry: '（干跑，线上未动）',
  mgFail: '失败：',
  mgNewId: '新笔记 ID：',
  delTitle: '删除笔记',
  delSub: '单程票：平台删除可能不进回收站，本工具会先存本地副本',
  delExpand: '展开删除区',
  delCollapse: '收起',
  delWarn: '官方 FAQ 自列 bug：删除后可能直接彻底删除、不进回收站。所以：① 每次只删一条；② 删前先把正文存到本地 trash/；③ 存不下就拒绝删除。',
  delIdLabel: '笔记 ID',
  delIdPh: '数字 ID（可从勾选带入）',
  delResolving: '正在解析…',
  delUseSel: '用勾选的那一条',
  delSelNeed: '先在左侧树上勾选要删的笔记（可多选），然后点下方「用勾选的笔记」。',
  delIdsTitle: '将删除 {n} 条：',
  delClearIds: '清空列表',
  delSkipTrash: '不备份直接删（本地镜像里没有这条笔记时选它）',
  delAck: '我知道删除可能不可恢复',
  delDry: '干跑（先备份到 trash/，不删）',
  delArm: '准备删除…',
  delReally: '真的删掉（不可恢复）',
  delOk: '完成。',
  delOkDry: '（干跑，线上未动）',
  delFail: '失败：',
  delTrashAt: '本地副本：',
  undoHint: '第一步是干跑，不会发包。确认清单对再点真撤销。',
  undoNotes: '{n} 条',
  undoDry: '干跑',
  undoRealArm: '我要撤销 → 再点一次',
  undoRealNow: '确认撤销',
  undoRunning: '正在撤销…',
  undoDone: '完成',
  undoErr: '失败：',
  undoDoneList: '已撤销的批次：',
  undoStatusUndone: '已撤销',
  unitLectures: ' 条',
  unitNotes: ' 条',
  selCount: '已选 {n} 讲',
  selClear: '清空',
  selMove: '移动 / 生成计划 →',
  selHint: '每一层都能勾：选知识库 = 整个库，选系列 = 整个标签组，选讲 = 单篇。',
  selHintKb: '选中整个知识库',
  selHintCourse: '选中整个系列',
  selHintBook: '选中整本书',
  applyEmpty: '还没有待执行的计划。去「分类调整」勾选要动的笔记，或去「自动归类」一次归完。',
  applyBuilding: '正在把选中的层级解析成具体笔记，并生成计划（不联网）…',
  applyFail: '生成计划失败：',
  applySummary: '共 {n} 个动作。这一步只预览，不连网；点下面的按钮才真正写线上。',
  applyDryRun: '先干跑（不发写请求）',
  applyRunning: '执行中…',
  applyRealArm: '我要真写 → 需再点一次',
  applyRealNow: '确认写入线上（不可撤销）',
  applyErr: '失败：',
  colOp: '动作',
  colTarget: '目标',
  colCount: '条数',
  targetKb: '知识库 ',
  moreRows: '…还有 {n} 个动作未展开',
  planFile: '计划文件：',
  targetLabel: '移动到：',
  targetKbOpt: '知识库',
  targetTagOpt: '标签',
  topicIdPh: 'topic_id',
  kbPickPh: '选择知识库…',
  kbPickNew: '＋ 新建知识库（手填名字）',
  kbNewNamePh: '新库名',
  tagPh: '新标签名',
  logLoading: '正在读日志…',
  logFail: '读日志失败：',
  logReload: '刷新',
  logEmpty: '还没有执行记录。所有写操作都会落到 <数据目录>/logs/ 下的审计文件。',
  overviewTitle: '当前笔记现状',
  overviewTitleEmpty: '本地镜像还是空的。先跑一次下载，Markdown 就会出现在这里。',
  applyTitle: '确认与执行',
  logTitle: '执行日志',
  title: 'Mgetbrain · 得到大脑笔记整理',
  intro: '通过官方 OpenAPI 整理得到大脑（原 Get笔记）。这里填写账号凭据与统一数据目录，保存即生效、无需重启。',
  // —— 重点速览（设置页最上面三句）——
  kpTitle: '重点：四件事看一眼就够',
  kp1Head: '要什么：',
  kp1Body: '一个「API Key」+ 一个「Client ID」，在 biji.com/openapi 创建应用后拿到。只填这两个就能用，其余都有默认值。',
  kp2Head: '去哪用：',
  kp2Body: '左侧边栏「Mgetbrain」工作台：归整笔记、批量归类、执行与回退都在那里。这个设置页只管接入与开关。',
  kp3Head: '注意：',
  kp3Body: '所有写操作都要你手动确认（先干跑再真写），每次真写前会自动存一份本地快照，可回退。',
  kp4Head: '接口与更新：',
  kp4Body: '后台直连得到大脑 OpenAPI（文档 doc.biji.com）；版本与每次改了什么见插件目录 README 第 11 节。',
  kpVer: '当前版本 v{ver}（{date}）',
  kpGoCred: '去填凭据',
  kpGoTest: '测试连接',
  kpGoUsage: '看怎么用',
  groupCredentials: '账号凭据',
  groupData: '下载与目录',
  groupAdvanced: '高级',
  apiKey: 'API Key',
  apiKeyHint: 'gk_live_…；会员账号在开放平台创建应用获取。留空则用环境变量或 apiKeyFile。',
  clientId: 'Client ID',
  clientIdHint: 'cli_…；与 API Key 成对。',
  apiKeyFile: '凭据文件（备用）',
  apiKeyFileHint: '本地 json 路径，含 {"api_key","client_id"}。只在凭据库没有完整 Key+Client ID 时才生效；两个都存了就不看这个。路径写错会在自检里报错。',
  apiBase: 'OpenAPI 地址',
  dataDir: '统一数据目录',
  dataDirHint: '下载 / 中间产物 / 快照 / 日志 / 审计 / 计划全归它。留空 = 用下面那个默认值（首次运行自动创建）；相对路径相对工作区根，改绝对路径则直接用。',
  dataDirDefault: '（留空 = 默认值，首次运行自动创建）',
  dirDefaultDerived: '留空 → 由代码推导，规则是「仓库所在目录的上一级」+ data-<插件短名>',
  dirExample: '例：仓库在 C:\\dsh\\dw-plugin，插件在 C:\\dsh\\dw-plugin\\dsh-getbrain → 数据落在 C:\\dsh\\data-getbrain，与 dw-plugin 平级，不在 Git 里。',
  dirExampleLabel: '具体例子',
  dirHead: '数据存哪里、存了什么',
  dirWhere: '配置值',
  dirResolved: '实际位置',
  dirRelToWorkspace: '相对路径，实解析到工作区根目录下',
  dirAbsolute: '绝对路径，直接使用',
  dirWhat: '存什么',
  dirWhatVal: '笔记全文 Markdown、AI 总结、整理快照、审计日志、计划文件',
  dirMedia: '不存什么',
  dirMediaVal: '音频 / 视频二进制永不下载；图片默认关闭（需手动开启）',
  dirWhen: '什么时候有内容',
  dirWhenVal: '目录自动创建，无需初始化；跑一次「下载」才会出现 Markdown。刚装完是空的。',
  images: '下载图片',
  imagesHint: '默认只取全文字；音频/视频二进制为硬约束永不下载。',
  minInterval: '请求最小间隔（秒）',
  pythonPath: 'Python 解释器',
  pythonTimeoutMs: '单次调用超时（毫秒）',
  saved: '已保存',
  save: '保存',
  saving: '保存中…',
  discard: '放弃修改',
  loading: '正在读取配置…',
  unavailable: '配置命名空间暂不可用（插件未激活或应用需重启）。',
  readonly: '当前配置为只读（可能被更高优先级补丁覆盖）。',
  secretPlaceholder: '（已保存，留空表示不修改）',
  secretEmpty: '（未设置）',
  saveFailed: '保存失败，请重试。',
  restartHint: '提示：面板保存后即时生效，无需重启；下次调用工具就用新值。',
  guideHint: '完整说明见插件目录里的 README.md（dsh-getbrain\\README.md），不在数据目录。',

  // —— 安全凭据（写入 DSH 凭据库，不进组合树）——
  credTitle: '账号凭据（安全存储）',
  credExplain: '保存后写入 DSH 凭据库 $DSH_HOME/.credentials.yaml，不会进入插件配置（组合树）明文，也不出现在日志里。实测：这个文件的 ACL 跟普通配置文件完全一样（SYSTEM / Administrators / 你本人 均完全控制），所以它不是 OS 密钥链，也不比放明文配置更难被同账号程序读到；它只是不落组合树、不会被配置导出带走。',
  apiKeyHint2: '开放平台创建的 API Key（gk_live_…）。填一次保存即可，以后不会回显。',
  clientIdHint2: '与 API Key 成对的 Client ID（cli_…）。',
  saveCred: '保存凭据',
  savingCred: '保存中…',
  credSaved: '凭据已保存到 DSH 凭据库。',
  credFailed: '凭据保存失败，请重试。',
  credClear: '清除已存密钥',
  credCleared: '已从凭据库删除。',
  credNotWritable: '凭据库为只读，无法从这里写入。',
  credNoService: 'DSH 凭据服务未挂载，密钥输入已禁用。请检查 credentials 服务是否启用。',

  // —— 接入信息 ——
  statusTitle: '接入信息',
  statusIntro: '打开本页会自动跑一次 gn.py doctor：纯本地检查（解释器、目录、限速、凭据来源），不联网、不耗配额，跟会话里的 getnote_doctor 是同一条命令。下面那个「测试连接」不是同一件事——它是 doctor --live，会真发一次只读请求。',
  testConn: '测试连接（doctor --live，耗 1 次配额）',
  testing: '测试中…',
  connOk: '✅ 认证通过，已可调用',
  connFail: '❌ 未通过，请看下方诊断',
  originLabel: '凭据来源',
  dataDirLabel: '数据目录',
  apiBaseLabel: 'API 地址',
  memberLabel: '会员状态',
  memberUnknown: '未测试',
  quotaLabel: '配额',
  quotaNone: '官方未在响应头下发（只能靠 429 判断）',
  quotaNeedLive: '点「测试连接」后才有（doctor --live 会真发一次请求）',
  copyUsage: '复制给 AI',
  copied: '已复制 ✓',
  copiedManual: '浏览器不允许直接写剪贴板；已帮你选中下方文字，按 Ctrl+C 复制。',
  noStatus: '本地自检（doctor）还没回来——刷新页面重试。',

  // —— 怎么用 ——
  usageTitle: '给 AI 的指令示例',
  usageIntro: '下面这些话可以直接粘到对话里问 AI（AI 看不到你的界面，得靠这些指令）。点右侧按钮可整段复制。',
  usageForAI: '复制后粘贴到对话，AI 就知道怎么操作这个插件；不复制也不影响你自己用面板。',
  // —— 版本与接口 ——
  verTitle: '版本与接口',
  verApiLabel: 'API 文档',
  verApiVal: 'doc.biji.com（上次核对 2026-11-29）',
  verMcpLabel: '官方 MCP',
  verMcpVal: '@getnote/mcp v1.13.0（2026-11-26 发布；本插件未使用，直连同一 OpenAPI）',
  verCliLabel: '本插件 / CLI',
  verCliVal: 'v{ver}（{date}）',
  // locale 的 t() 只返回字符串，不能给数组。用法逐条平铺。
  usage1: '「先跑一下 getnote_doctor」— 本地自检，确认目录与限速',
  usage2: '「用 getnote_download 把笔记全量下载下来」— 只拉全文字，默认不拉音视频',
  usage3: '「做一次 getnote_backup 快照」— 任何写操作前必须做',
  usage4: '「搜一下我笔记里关于 XX 的内容」— getnote_search 语义检索',
  usage5: '「列一下我的知识库」— getnote_topics',
  usage6: '「把 A、B 两篇重复笔记合并」— 我会先生成 plan 给你确认，你同意后才 getnote_apply',
  usageSafety: '安全约束：默认只读；写操作必须先给 plan 并得到你明确确认；删除按不可逆对待，需双重闸门。',
  // —— 本地检索 / 发布 / 归属分布（2026-11-26 补进词典；之前只有内联默认值）——
  pkmSearchTitle: '本地检索与发布',
  pkmSearchIntro: '检索只查本地镜像，不联网、不耗配额；结果是字面匹配，不是语义检索。',
  pkmSearchPh: '搜标题或正文，例如：高考 强基',
  pkmSearching: '检索中…',
  pkmHitN: '命中 ',
  pkmHitUnit: ' 条',
  pkmHitCap: '（最多显示 20）',
  pkmNoHit: '没有命中。这是字面检索——试试更短的关键词。',
  pkmNeedIndex: '还没有本地索引。点下面的「建索引」——全量约 40 秒，只写本地文件，不联网、不耗配额。',
  pkmBuildIndex: '建索引',
  pkmPubTitle: '按知识库导出成可发布的站点',
  pkmPubIntro: '选一个库，导出一个自包含目录（索引页 + 每篇一页 + 搜索页）。不带凭据、不用联网。',
  pkmPubPh: '知识库名，例如：university',
  pkmPubGo: '导出',
  pkmPublishing: '正在导出…',
  pkmPubDone: '已导出',
  pkmPubHow: '打开该目录的 index.html 即可阅读，search.html 是纯前端搜索；整个目录可打包发人，不依赖网络与凭据。',
  pkmOwnerAll: '全部人',
  pkmOwnerMe: '我',
  pkmOwnerKid: '孩子',
  pkmOwnerSpouse: '老婆',
  pkmOwnerShared: '共用',
  pkmOwnerUnknown: '未知',
  ownDistTitle: '这个账号里都有谁的内容',
  ownDistIntro: '这是三个人共用的一个账号：我、孩子、老婆。归属按知识库、标题、正文三种本地信号判定。',
  ownDistUnavailable: '归属统计没拿到（可能镜像还没下载完）。它只读本地文件，不影响其他功能。',
  ownDistScope: '全账号 ',
  ownUnit: ' 篇',
  ownSelfRecorded: '自己记的 ',
  ownDistOnly: ' 篇是自己记的——只有这批带工作方向和待办。',
  ownDistBlank: '其中空白/测试笔记 ',
  ownDistBlank2: ' 篇，不用管。',
  ownDistUnknown: '判不出来的 ',
  ownDistUnknown2: ' 篇需要你指一下（不自动猜）。在检索里把归属选「未知」就能逐条看。',
  ownDistAllDone: '自己记的笔记都已分清归属。',
  ownDistConf: '归属配置：',
}

const en = {
  nav: 'Mgetbrain',
  panelName: 'Mgetbrain',
  cgTitle: 'Organize by course',
  cgSub: 'Merge one lecture out of its highlights; old ones go to Trash',
  cgRefresh: 'Rescan',
  cgLoading: 'Aggregating locally (no network; scans 4000+ file headers)…',
  cgFail: 'Failed: ',
  cgStat: '{c} courses, {n} notes with a source. Expand to books, then lectures.',
  cgSearchPh: 'Search course or book…',
  cgShown: 'Showing {a} / {b}',
  cgEmpty: 'No matching course.',
  cgActTitle: 'Build archive plan',
  cgActHint: 'Move old highlights to Trash and tag them merged. Plan only, no writes.',
  cgGen: 'Build archive plan for the search term',
  cgGenBusy: 'Building…',
  cgGenWhy: 'Type a course or book keyword above first, to avoid mistakes',
  cgGenNote: 'Jumps to Review & apply, where you dry-run and confirm',
  cgGenFail: 'Failed: ',
  cgMerge: 'Merge',
  cgMergeWhy: 'Merge this lecture into one note (dry-run first)',
  cgMergeFew: 'Only one highlight here; nothing to merge',
  cgMergeTooBig: 'This lecture has {n} highlights, over the {m}-per-merge cap — needs batching',
  pvBack: '← Back to list',

  segCourseHint: 'Automatic: grouped by the platform\'s own "same lecture" ids. One merge button per lecture; old notes are never deleted.',
  segKbHint: 'Manual: tick any notes (across lectures) → choose a knowledge base to move them to, or merge them below.',
  segAiHint: 'Read-only: bundle the selected notes for the AI; writes nothing.',
  cgWorking: 'Working out how to merge this lecture…',
  cgCancel: 'Cancel',
  cgMerged: 'Merged',
  cgPreviewTitle: 'Preview: {t}',
  cgPreviewBody: 'Will merge {n} highlights into one note; old notes are kept.',
  cgConfirmMerge: 'Confirm merge (creates a new note_id)',
  cgMergedOk: 'Merged into one note, new note_id: {id}',
  localFirst: 'Local first',
  subtitle: 'See the real hierarchy here, adjust categories, and only write to the server after you confirm.',
  invTitle: 'Hierarchy',
  invLoading: 'Rebuilding the hierarchy locally (offline; scanning 4000+ file headers, ~1–3s)…',
  invFail: 'Failed to read: ',
  invFailHint: 'Most likely the local mirror has not been downloaded yet. Ask "download all notes with getnote_download" in a session first.',
  invEmpty: 'The local mirror is empty — nothing to classify yet.',
  loadFail: 'Load failed: ',
  mirrorTitle: 'Local mirror',
  statTotal: 'Local mirror',
  statTotalHint: 'Markdown files',
  statNoTopic: 'No knowledge base',
  statNoTag: 'No tags',
  statCourses: 'Splittable series',
  statCoursesHint: 'sorted by size',
  biggestTitle: 'Where to start',
  typesTitle: 'Note types',
  dirLabel: 'Mirror dir: ',
  applyGuard: 'Dry-run first; nothing is sent until you confirm.',
  invIntro: 'The platform has only two flat things: knowledge bases (the ones you create) and tags (on notes). Neither has a parent/child hierarchy. The "series" level is NOT a tag hierarchy — it is a local grouping by each note\'s first content tag; "book" and "lecture" are derived locally from the title / article. The "目录" in 得到大脑 means something else: the table of contents inside a note (the AI summary sections).',
  invDirOnly: 'Structure: knowledge base (platform, flat) → series (grouped by first content tag, unique) → book (from title) → lecture (by article).',
  invStat: '{t} notes total, {u} not in any knowledge base, {s} without a source.',
  // —— top level is split into three kinds ——
  secOwnKb: 'My knowledge bases',
  secOwnKbHint: '{n}',
  secOwnKbEmpty: 'No self-built knowledge base yet.',
  secUntopiced: 'Unfiled',
  secUntopicedHint: '{n} notes not in any KB',
  untopicedName: 'No knowledge base',
  secShelf: 'Ebook shelves',
  secShelfHint: '{n} · generated by 得到',
  shelfShow: 'Show shelves ({n} books you have bought)',
  shelfHide: 'Hide shelves (bought books)',
  badgeShelf: 'book',
  secUnknown: 'Unclassified',
  secUnknownHint: 'scope cache missing — cannot tell KBs from shelves',
  secUnknownAction: 'Run gn.py kb-scopes once to tell them apart.',
  // —— auto-classify tab ——
  autoTitle: 'Auto-classify',
  autoSub: 'Group by author / bootcamp / large series; builds a plan only',
  autoWhy: 'Four rules, each explainable: (1) author series (e.g. Wan Weigang · Elite Daily 6 → 万维钢); (2) bootcamps; (3) a single series with 30+ notes; (4) everything else untouched.',
  autoWhy2: 'Why not fully automatic: leftover series average 1.7 notes each; forcing them together only creates new junk KBs.',
  autoBuild: 'Build classification plan (computes only, writes nothing)',
  autoBuilding: 'Building the plan…',
  autoScope: 'Currently classifiable: {n} unfiled notes.',
  autoIdle: 'Click the button to build a plan. It only recomputes the local mirror — no network, no changes online.',
  autoLoading: 'Scanning 4000+ file headers and grouping by rule…',
  autoFail: 'Build failed: ',
  autoStatGroups: 'KB to create',
  autoStatGroupsHint: 'groups large enough',
  autoStatMove: 'To be filed',
  autoStatMoveHint: 'notes',
  autoStatKeep: 'Untouched',
  autoStatKeepHint: 'tiny series, left as is',
  autoStatActions: 'Actions',
  autoStatActionsHint: 'dry-run before writing',
  autoGroupsTitle: 'These knowledge bases will be created',
  autoSkipTitle: 'Left as is',
  autoSkipOne: 'The remaining tiny folders (1.7 notes on average) are left alone — no new knowledge bases for them.',
  autoSkipWhy: 'These series are too small (1.7 notes on average); creating a KB for each yields a pile of empty shells. Hit dry-run below for the full list.',
  autoNextTitle: 'Next step',
  autoNext: 'Dry-run first: no requests sent, it just prints each 20-note batch. Once that looks right, go to "Apply" and write for real.',
  autoDry: 'Dry-run (sends nothing)',
  autoRunning: 'Running…',
  // —— AI actions tab ——
  aiTitle: 'AI actions',
  aiSub: 'Sprout / Interrogate / Link: fetch context + editable prompts; results are never written back',
  aiHow: 'Two ways: type a note id, or tick a lecture under Organize and click “Use the lecture selected in Organize”.',
  aiNoteIdPh: 'note id (digits)',
  aiLoadPack: 'Load context pack',
  aiPacking: 'Fetching context…',
  aiPacking2: 'Scanning the local mirror for related context…',
  aiPackFail: 'Failed: ',
  aiCheckSprout: 'Check platform sprout',
  aiSproutHas: 'The platform already has sprout content; fetched it.',
  aiSproutNone: 'No sprout on the platform yet. Generate it below with AI, or tap sprout in the app.',
  aiPackTitle: 'Context pack (what the AI sees)',
  aiPackCenter: 'Center: ',
  aiPackSiblings: 'Same series: ',
  aiPackRelated: 'Cross-series related: ',
  aiSibTitle: 'Other lectures in the same series:',
  aiRelTitle: 'Cross-series related (matched terms):',
  aiActsTitle: 'Actions (each button binds one prompt)',
  aiPromptLabel: 'This is what it asks the AI (edit under dataDir/prompts):',
  aiBuild: 'Compose the AI payload',
  aiBuildHint: 'Copy it into the conversation, or just say “run this once”',
  aiPayloadTitle: 'Payload to send to the AI',
  autoSeeAI: 'Only want AI to think with you, without filing anything? That page writes nothing.',
  autoGoAI: 'Open AI actions →',
  aiSeeAuto: 'Want to file all unfiled notes at once? That writes to the platform — use Batch file.',
  aiGoAuto: 'Open batch file →',
  aiCopy: 'Copy',
  aiIdle: 'Enter a note id and load the context pack first. Actions appear only when a pack exists.',
  // —— notes inside a lecture / copy id ——
  lecToggleHint: 'Expand the notes inside this lecture; copy a note_id from any of them',
  lecNotesLoading: 'Reading the notes in this lecture…',
  lecNotesFail: 'Failed to read: ',
  lecNotesEmpty: 'No notes inside this lecture.',
  copyId: 'Copy ID',
  copiedId: 'Copied',
  copyFallback: 'Selected — press Ctrl+C (the browser refused clipboard write)',
  aiPickFromTree: 'Use the lecture selected in Organize',
  aiPickHint: 'No need to type an id: tick a lecture under Organize, then come back and click here.',
  aiPickNone: 'Nothing is ticked under Organize.',
  aiPickFail: 'Could not pick: ',
  aiPickTitle: 'Pick one note',
  aiPickSub: 'That selection resolves to {n} notes — click one to fill the box.',
  aiPickUse: 'Use this',
  // —— navigation (4 top-level entries) ——
  navOrganize: 'organize',
  navStatus: 'status & log',
  // —— segmented control inside "organize" ——
  segOrganizeLabel: 'How to organize',
  segCourse: 'by lecture',
  segKb: 'by topic',
  segAi: 'AI with me',
  segCourseWhy: 'Highlights from courses and ebooks, merged one lecture at a time',
  segKbWhy: 'Browse topic / series / book, tick items, then move or merge in bulk',
  segAiWhy: 'Read-only: fetch source material and prompts, writes nothing',
  segStatusLabel: 'What to show',
  segNow: 'library status',
  segLog: 'audit log',
  // old top-level labels removed (see the zh block for why)
  navAuto: 'batch file',
  navApply: 'execute / undo',
  // —— pick-from-selection / preview / move ——
  selMerge: 'Merge',
  selMergeHint: 'Resolve the ticked levels into notes and load them into the merge box below',
  selDelete: 'Delete',
  selDelHint: 'Handles one note only; tick a single lecture if you have many',
  selPreview: 'Preview ticks',
  selPrevHint: 'Resolve the ticked levels into notes and preview them (or just click a row on the left)',
  mgBrought: 'Loaded ',
  mgBroughtUnit: ' notes as merge source',
  pvTitle: 'Note preview (local mirror)',
  pvClear: 'Clear preview',
  pvHint: 'Click any row on the left (series / book / lecture) to see its first note here. Ticking is a separate thing: tick the box on the left to select, for merging and moving.',
  pvEmpty: 'No notes to preview.',
  rowPrevHint: 'Click to preview the first note; tick the box to select',
  // —— tag view ——
  tvTitle: 'Organize by tag',
  tvSub: 'Knowledge bases are flat (the platform has no folders); depth comes from / in tag names',
  tvBack: '← By knowledge base',
  tvLoading: 'Aggregating tags locally (no network; scans 4000+ file headers)…',
  tvFail: 'Failed: ',
  tvStat: '{t} tags, {n} notes without one. Separator: {sep}',
  tvTagHint: 'Click to fill this tag into "From tag" below',
  tvToggleKids: 'Expand/collapse child tags',
  tvSearchPh: 'Search tag names… (over all {t})',
  tvMinLabel: 'At least',
  tvMinUnit: '{n} notes',
  tvAll: 'No filter, show all',
  tvShown: 'Showing {a} / {b}',
  tvNoHit: 'No tag name contains "{q}".',
  tvNoTag: 'No tags under this filter; lower "At least" or tick "show all".',
  tvManageTitle: 'Tag actions',
  tvManageHint: 'Expand a tag above, or type a tag name. Every write goes through a plan and a dry-run first.',
  tmFrom: 'From tag',
  tmFromPh: 'e.g. Project',
  tmTo: 'To tag',
  tmToPh: 'e.g. study/project (use / for depth)',
  tmRename: 'Rename/merge',
  tmRenameWhy: 'Needs both a from and a to tag, and they must differ',
  tmAddNow: 'Add only',
  tmAddWhy: 'Fill only the to tag, plus a from tag or a selection',
  tmDeleteAsk: 'Delete only',
  tmDelWhy: 'Fill the from tag to delete it (system tags cannot be deleted)',
  tmCreate: 'Create tag',
  tmCreateWhy: 'Create = a new tag name plus an anchor note id (the platform can only create tags by tagging a note)',
  tmAnchor: 'Anchor note',
  tmAnchorPh: 'A note id (use your own draft)',
  tmAnchorHint: 'Fill once; the new tags appear on that note and can be removed later',
  tmCreateSkipped: 'Already existed, skipped: {list}',
  tmBuilding: 'Building plan…',
  tmHint: 'Only "To tag" = add that tag to the selected notes. Both = rename (add new + remove old). {n} tagged notes in total.',
  tmOk: 'Plan ready: ',
  tmFail: 'Failed: ',
  tmGoApply: 'Go to Apply & undo →',
  // —— AI advice ——
  aiAdvTitle: 'Let AI organize these',
  aiAdvHint: 'The panel states the intent, the AI in your chat decides, the plugin performs the writes. Tick notes, generate the prompt for the AI, then paste its list back to build a plan.',
  aiAdvGen: 'Generate prompt (for ',
  aiAdvGenSuffix: ' ticked)',
  aiAdvBuilding: 'Resolving…',
  aiAdvPh: 'Click "Generate prompt" above, then paste the list the AI sends back here',
  aiAdvCopy: 'Copy for AI',
  aiAdvCopyFail: 'Selected — press Ctrl+C',
  aiAdvBuild: 'Build plan from this list',
  aiAdvBuilding2: 'Building plan…',
  aiAdvPrune: 'Also drop old tags missing from the new list',
  aiAdvOk: 'Plan ready ({n} actions across {m} notes)',
  aiAdvFail: 'Failed: ',
  aiAdvGoApply: 'Go to Apply & undo →',
  viewTag: 'By tag',
  viewKb: 'By KB',
  iconNote: 'A note (with several highlights)',
  iconNoteLine: 'A single note',
  pvLoading: 'Reading the local mirror…',
  pvFail: 'Failed to read: ',
  pvOpen: 'Open original',
  pvBtn: 'Preview',
  // —— scenario nav (merged into the row above) ——
  // —— apply page ——
  applyStepTitle: 'Three steps before anything is written',
  applyStep1: '1. Read the list: every row below is a real action.',
  applyStep2: '2. Dry-run first: sends nothing, just prints what would change.',
  applyStep3: '3. Then write: the button needs two clicks, and you can undo right after.',
  applySourceManual: 'manual selection',
  applySourceAuto: 'auto-classify',
  applyDryCardTitle: 'Dry-run result (nothing written)',
  applyDryCardHint: 'If the list and this result match, click “write for real” above.',
  applyRealCardTitle: 'Written to the platform',
  applyRealCardHint: 'A snapshot was taken; roll it back under “Undo” below.',
  applyFailCardTitle: 'Failed',
  applyAutoSummaryHint: 'This plan has many actions, so only a summary is shown; “dry-run” prints the batch list.',
  autoGoApply: 'Go to “Confirm & execute” to dry-run →',
  autoGoApplyHint: 'Dry-run and write live on that page only — so you always know which plan you just ran.',
  applyEmptyUndoHint: 'If you just wrote, you can roll it back below.',
  // —— undo section ——
  undoTitle: 'Undo',
  undoSub: 'Restores knowledge-base/tag membership only; never deletes notes',
  undoLoading: 'Reading undo records…',
  undoFail: 'Failed to read undo records: ',
  undoNone: 'No undoable batch. Every real write snapshots ownership first; undo relies on it.',
  // —— delete ——
  pkmTitle: 'What the AI can read',
  pkmSub: 'Read-only health check: no API calls, no quota used',
  pkmLoading: 'Reading the local mirror...',
  pkmFail: 'Read failed: ',
  pkmIdle: 'Loads once when you open this page.',
  pkmTotal: 'Notes',
  pkmTotalHint: 'total',
  pkmOwn: 'My own notes',
  pkmTodos: 'Open todos',
  pkmTodosHint: 'items',
  pkmDup: 'Name/ID clashes',
  pkmDupHint: 'groups',
  pkmTodoHead: 'Open todos',
  pkmNoTodo: 'No structured todos found. That does not mean everything is done - they may simply never have been written down.',
  pkmOwnHead: 'Where my own notes land',
  pkmUntagged: 'Still',
  pkmUntaggedUnit: 'own notes are filed nowhere, so the AI cannot tell what topic they belong to.',
  pkmIdsHead: 'Do names and IDs line up',
  pkmKindTag: 'Tag',
  pkmKindKb: 'Knowledge base',
  pkmNotesUnit: 'notes',
  pkmNoDup: 'No same-name-different-ID cases found.',
  pkmRefresh: 'Re-check',
  pkmOverlap: 'Knowledge-base names that duplicate tag names:',
  pkmOverlapHint: 'items (structural redundancy, not necessarily wrong)',
  pkmHint: 'These numbers come only from the local mirror. To get the AI to truly understand a topic, pull that note context with context-pack.',
  mgTitle: 'Merge notes',
  mgSub: 'Combine into one new note; all originals are kept',
  mgExpand: 'Open merge area',
  mgCollapse: 'Collapse',
  mgWarn: 'The platform has no merge API, so this reads the old bodies and writes one new note. Therefore: (1) the new note gets a brand-new ID and links to the old IDs break; (2) nothing is deleted here - use the delete area above to remove originals.',
  mgUseSel: 'Use current selection as merge source',
  mgSelNeed: 'Tick the notes to merge in the tree above (at least 2), or type IDs',
  mgPicked: 'Selected',
  mgPickedUnit: 'notes',
  mgClear: 'Clear',
  mgIdsLabel: 'Note IDs',
  mgIdsPh: 'Separate multiple IDs with commas or spaces (at least 2)',
  mgNewTitle: 'New note title',
  mgNewTitlePh: 'Leave empty to auto-name: Merge N - first title',
  mgAck: 'I understand the merge creates a brand-new note ID and links to the old ID break',
  mgDry: 'Dry run (preview only, no write)',
  mgArm: 'Prepare merge...',
  mgReally: 'Merge for real (create note)',
  mgOk: 'Done.',
  mgOkDry: ' (dry run, nothing written)',
  mgFail: 'Failed: ',
  mgNewId: 'New note ID: ',
  delTitle: 'Delete note',
  delSub: 'One-way: the platform may not keep a recycle bin, so a local copy is saved first',
  delExpand: 'Open delete area',
  delCollapse: 'Collapse',
  delWarn: 'The official FAQ lists this bug: deleting may remove the note permanently with no recycle bin. Hence: (1) one note at a time; (2) the body is copied to local trash/ before deleting; (3) if the copy fails, deletion is refused.',
  delIdLabel: 'Note ID',
  delIdPh: 'Numeric ID (can be filled from selection)',
  delResolving: 'Resolving…',
  delUseSel: 'Use the selected one',
  delSelNeed: 'Tick the notes to delete on the left tree (multiple allowed), then click "Use ticked notes" below.',
  delIdsTitle: 'Will delete {n} notes:',
  delClearIds: 'Clear list',
  delSkipTrash: 'Delete without backing up (tick this when the note is missing from the local mirror)',
  delAck: 'I understand deletion may be irreversible',
  delDry: 'Dry run (copy to trash/ first, do not delete)',
  delArm: 'Prepare to delete…',
  delReally: 'Delete for real (irreversible)',
  delOk: 'Done.',
  delOkDry: ' (dry run, nothing changed online)',
  delFail: 'Failed: ',
  delTrashAt: 'Local copy: ',
  undoHint: 'Step one is a dry-run; nothing is sent. Confirm the list, then click undo for real.',
  undoNotes: '{n} notes',
  undoDry: 'Dry-run',
  undoRealArm: 'Undo → click again',
  undoRealNow: 'Confirm undo',
  undoRunning: 'Undoing…',
  undoDone: 'Done',
  undoErr: 'Failed: ',
  undoDoneList: 'Undone batches:',
  undoStatusUndone: 'undone',
  unitLectures: ' notes',
  unitNotes: ' notes',
  selCount: '{n} lecture(s) selected',
  selClear: 'Clear',
  selMove: 'Move / build plan →',
  selHint: 'Every level is selectable: a knowledge base = the whole KB, a series = the whole tag group, a lecture = one note.',
  selHintKb: 'Select the whole knowledge base',
  selHintCourse: 'Select the whole series',
  selHintBook: 'Select the whole book',
  applyEmpty: 'No plan yet. Tick notes under Organize, or run Auto-classify to file everything at once.',
  applyBuilding: 'Resolving the selected levels into concrete notes and building the plan (offline)…',
  applyFail: 'Failed to build the plan: ',
  applySummary: '{n} action(s). This is a preview only — no network; nothing is written until you press the button below.',
  applyDryRun: 'Dry run first (no writes)',
  applyRunning: 'Running…',
  applyRealArm: 'I really want to write → press again',
  applyRealNow: 'Confirm writing to the server (irreversible)',
  applyErr: 'Failed: ',
  colOp: 'Action',
  colTarget: 'Target',
  colCount: 'Count',
  targetKb: 'Knowledge base ',
  moreRows: '…{n} more action(s) not shown',
  planFile: 'Plan file: ',
  targetLabel: 'Move to:',
  targetKbOpt: 'Knowledge base',
  targetTagOpt: 'Tag',
  topicIdPh: 'topic_id',
  kbPickPh: 'Choose a knowledge base…',
  kbPickNew: '＋ New knowledge base (type a name)',
  kbNewNamePh: 'New KB name',
  tagPh: 'New tag name',
  logLoading: 'Reading the log…',
  logFail: 'Failed to read the log: ',
  logReload: 'Refresh',
  logEmpty: 'No activity yet. Every write lands in the audit files under <dataDir>/logs/.',
  overviewTitle: 'Current state',
  overviewTitleEmpty: 'The local mirror is empty. Run a download and Markdown will show up here.',
  applyTitle: 'Review & apply',
  logTitle: 'Activity log',
  title: 'Mgetbrain · Notes Organizer',
  intro: 'Organize 得到大脑/Get笔记 via official OpenAPI. Set credentials and the unified data directory here — saving applies immediately, no restart needed.',
  // —— key points (top of the settings page) ——
  kpTitle: 'In short: four things',
  kp1Head: 'What you need:',
  kp1Body: 'An API Key plus a Client ID, both from creating an app at biji.com/openapi. Those two are enough — everything else has a default.',
  kp2Head: 'Where to work:',
  kp2Body: 'The Mgetbrain workbench in the left sidebar: filing, batch classification, apply and undo all live there. This page only covers the connection and switches.',
  kp3Head: 'Heads up:',
  kp3Body: 'Every write needs your explicit confirmation (dry-run first), and a local snapshot is taken before each real write so you can roll back.',
  kp4Head: 'API & updates:',
  kp4Body: 'The plugin talks to the Get笔记 OpenAPI directly (docs at doc.biji.com); the version and change log live in section 11 of the README inside the plugin folder.',
  kpVer: 'Version v{ver} ({date})',
  kpGoCred: 'Fill in credentials',
  kpGoTest: 'Test connection',
  kpGoUsage: 'How to use',
  groupCredentials: 'Credentials',
  groupData: 'Download & directories',
  groupAdvanced: 'Advanced',
  apiKey: 'API Key',
  apiKeyHint: 'gk_live_…; get it from the open platform with a member account. Leave empty to use env var or apiKeyFile.',
  clientId: 'Client ID',
  clientIdHint: 'cli_…; pairs with the API Key.',
  apiKeyFile: 'Credential file (fallback)',
  apiKeyFileHint: 'Local json path with {"api_key","client_id"}. Only used when the credential store does not supply both Key and Client ID; ignored once both are saved. A bad path is reported by the self-check.',
  apiBase: 'OpenAPI base URL',
  dataDir: 'Unified data directory',
  dataDirHint: 'Downloads / intermediate / snapshots / logs / audit / plans all live here. Leave empty to use the default below (created on first run); a relative path resolves under the workspace root, an absolute path is used as-is.',
  dataDirDefault: '(empty = default, created on first run)',
  dirDefaultDerived: 'empty → derived in code as <parent of the repo> + data-<plugin short name>',
  dirExample: 'Example: repo at C:\\dsh\\dw-plugin, plugin at C:\\dsh\\dw-plugin\\dsh-getbrain → data lands in C:\\dsh\\data-getbrain, a sibling of dw-plugin, outside Git.',
  dirExampleLabel: 'Concrete example',
  dirHead: 'Where data lives & what it contains',
  dirWhere: 'Configured value',
  dirResolved: 'Resolved to',
  dirRelToWorkspace: 'Relative — resolved under the workspace root',
  dirAbsolute: 'Absolute — used as-is',
  dirWhat: 'Stores',
  dirWhatVal: 'Full-text note Markdown, AI summaries, organize snapshots, audit logs, plan files',
  dirMedia: 'Never stores',
  dirMediaVal: 'Audio/video binaries are never downloaded; images off by default',
  dirWhen: 'When it fills up',
  dirWhenVal: 'Created automatically, no setup needed. Markdown appears only after you run a download; empty on a fresh install.',
  images: 'Download images',
  imagesHint: 'Default: full text only. Audio/video binaries are never downloaded (hard rule).',
  minInterval: 'Min request interval (s)',
  pythonPath: 'Python interpreter',
  pythonTimeoutMs: 'Call timeout (ms)',
  saved: 'Saved',
  save: 'Save',
  saving: 'Saving…',
  discard: 'Discard',
  loading: 'Loading configuration…',
  unavailable: 'Configuration namespace is unavailable (plugin inactive or app needs a restart).',
  readonly: 'Configuration is read-only (possibly overridden by a higher-priority patch).',
  secretPlaceholder: '(saved — leave empty to keep)',
  secretEmpty: '(not set)',
  saveFailed: 'Save failed — please retry.',
  restartHint: 'Saved values apply immediately — no restart needed.',
  guideHint: 'Full guide: README.md inside the plugin folder (dsh-getbrain\\README.md), not the data directory.',
  credTitle: 'Credentials (secure storage)',
  credExplain: 'Saved to the DSH credential store $DSH_HOME/.credentials.yaml — never written into the plugin configuration (composition tree) as plaintext, and never logged. Measured: this file has exactly the same ACL as an ordinary config file (SYSTEM / Administrators / you all have FullControl), so it is NOT an OS keychain and is not harder for another process under the same account to read; its only real benefit is staying out of the composition tree and out of config exports.',
  apiKeyHint2: 'API Key from the open platform (gk_live_…). Enter once and save; it is never echoed back.',
  clientIdHint2: 'Client ID paired with the API Key (cli_…).',
  saveCred: 'Save credentials',
  savingCred: 'Saving…',
  credSaved: 'Credentials saved to the DSH credential store.',
  credFailed: 'Failed to save credentials — please retry.',
  credClear: 'Clear stored keys',
  credCleared: 'Removed from the credential store.',
  credNotWritable: 'The credential store is read-only; cannot write from here.',
  credNoService: 'The DSH credential service is not mounted, so key input is disabled. Check that the credentials service is enabled.',

  statusTitle: 'Connection info',
  statusIntro: 'Opening this page automatically runs gn.py doctor: a purely local check (interpreter, directories, rate limit, credential source) that makes no network call and burns no quota — it is the same command as getnote_doctor. "Test connection" below is a different thing: doctor --live, which really sends one read-only request.',
  testConn: 'Test connection (doctor --live, 1 quota)',
  testing: 'Testing…',
  connOk: '✅ Authenticated — ready to use',
  connFail: '❌ Not authenticated — see diagnostics below',
  originLabel: 'Credential source',
  dataDirLabel: 'Data directory',
  apiBaseLabel: 'API base',
  memberLabel: 'Membership',
  memberUnknown: 'not tested',
  quotaLabel: 'Quota',
  quotaNone: 'not sent by the API (only 429 reveals it)',
  quotaNeedLive: 'only after "Test connection" (doctor --live sends a real request)',
  copyUsage: 'Copy for AI',
  copied: 'Copied ✓',
  copiedManual: 'The browser blocked clipboard access; the text below is selected — press Ctrl+C to copy.',
  noStatus: 'Local self-check (doctor) has not returned yet — refresh the page.',

  usageTitle: 'Example prompts for the AI',
  usageIntro: 'Paste any of these into the chat to ask the AI (it cannot see your UI, so it needs these prompts). The button on the right copies the whole block.',
  usageForAI: 'Paste it into the conversation and the AI knows how to drive this plugin. Not copying it does not affect using the panel yourself.',
  // —— version & API ——
  verTitle: 'Version & API',
  verApiLabel: 'API docs',
  verApiVal: 'doc.biji.com (last checked 2026-11-29)',
  verMcpLabel: 'Official MCP',
  verMcpVal: '@getnote/mcp v1.13.0 (released 2026-11-26; not used here — this plugin calls the same OpenAPI directly)',
  verCliLabel: 'This plugin / CLI',
  verCliVal: 'v{ver} ({date})',
  usage1: '"Run getnote_doctor" — local self-check of directories and rate limit',
  usage2: '"Use getnote_download to fetch all notes" — full text only, no audio/video',
  usage3: '"Take a getnote_backup snapshot" — required before any write',
  usage4: '"Search my notes for XX" — getnote_search semantic search',
  usage5: '"List my knowledge bases" — getnote_topics',
  usage6: '"Merge duplicates A and B" — I will draft a plan for your approval, then getnote_apply',
  usageSafety: 'Safety: read-only by default; writes require a plan and your explicit confirmation; deletion is treated as irreversible with a double gate.',
  // —— local search / publish / owner distribution (added 2026-11-26; previously inline defaults only) ——
  pkmSearchTitle: 'Local search & publish',
  pkmSearchIntro: 'Search only looks at the local mirror: no network, no quota. Results are literal matches, not semantic search.',
  pkmSearchPh: 'Search title or body, e.g.: 高考 强基',
  pkmSearching: 'Searching…',
  pkmHitN: 'Hits ',
  pkmHitUnit: '',
  pkmHitCap: '(up to 20 shown)',
  pkmNoHit: 'No hits. This is literal search — try a shorter keyword.',
  pkmNeedIndex: 'No local index yet. Click "Build index" below — about 40s for a full build, local files only, no network, no quota.',
  pkmBuildIndex: 'Build index',
  pkmPubTitle: 'Export a knowledge base as a publishable site',
  pkmPubIntro: 'Pick a base and export a self-contained folder (index + one page per note + search). No credentials, no network.',
  pkmPubPh: 'Knowledge base name, e.g.: university',
  pkmPubGo: 'Export',
  pkmPublishing: 'Exporting…',
  pkmPubDone: 'Exported',
  pkmPubHow: 'Open index.html in that folder to read; search.html is a pure front-end search. The whole folder can be zipped and shared — no network or credentials needed.',
  pkmOwnerAll: 'Everyone',
  pkmOwnerMe: 'Me',
  pkmOwnerKid: 'Kid',
  pkmOwnerSpouse: 'Spouse',
  pkmOwnerShared: 'Shared',
  pkmOwnerUnknown: 'Unknown',
  ownDistTitle: 'Whose content is in this account',
  ownDistIntro: 'One account shared by three people: me, my kid, my spouse. Ownership is inferred from three local signals: knowledge base, title, body.',
  ownDistUnavailable: 'Owner stats unavailable (the mirror may not be fully downloaded yet). It only reads local files and does not affect other features.',
  ownDistScope: 'Whole account ',
  ownUnit: ' notes',
  ownSelfRecorded: 'self-recorded ',
  ownDistOnly: ' are your own — only these carry work direction and to-dos.',
  ownDistBlank: 'of which blank/test notes ',
  ownDistBlank2: ' — nothing to do.',
  ownDistUnknown: 'undetermined ',
  ownDistUnknown2: ' need your call (not guessed). Pick "Unknown" in search to go through them one by one.',
  ownDistAllDone: 'All self-recorded notes have an owner.',
  ownDistConf: 'Ownership config: ',
}

// 表单字段定义：只列**非秘密**字段。密钥（apiKey/clientId）走 DSH 凭据库，
// 不进 config，所以不在这里。
// FIELDS 里每项的 key 与 index.js 的 Config 字段一一对应。
// 只留真正需要人改的三项。
//
// 移除的四个字段（2026-11-10 按用户反馈精简）：
//   apiBase       —— 官方地址固定 https://openapi.biji.com，改错只会搞坏
//   minInterval   —— 默认 0.55s ≈ 1.8 req/s，官方限流 read 5/s，已经安全余量足够
//   pythonPath    —— gn.ps1 / index.js 会自动找 bundled Python，手填反而容易错
//   pythonTimeoutMs —— 默认 600000ms；面板自检另有 20/45s 独立超时
// 这四个字段仍在 Config schema 里（cordis.patch.yml 可改），只是不占面板。
const FIELDS = [
  { key: 'apiKeyFile', type: 'text', group: 'groupCredentials', label: 'apiKeyFile', hint: 'apiKeyFileHint' },
  { key: 'dataDir', type: 'text', group: 'groupData', label: 'dataDir', hint: 'dataDirHint' },
  { key: 'media.images', type: 'bool', group: 'groupData', label: 'images', hint: 'imagesHint' },
]

function getPath(obj, path) {
  return path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), obj)
}

function styles() {
  // 全部用主题 token，不用字面颜色（官方 UI 规则）
  const c = 'var(--dsw-alias-label-primary)'
  const c3 = 'var(--dsw-alias-label-tertiary)'
  const border = 'var(--dsw-alias-border-l4)'
  const bg = 'var(--dsw-alias-bg-layer-1)'
  return {
    section: { maxWidth: 760, display: 'flex', flexDirection: 'column', gap: 14, color: c },
    h2: { margin: 0, fontSize: 18, fontWeight: 600 },
    p: { margin: 0, fontSize: 13, color: c3, lineHeight: '20px' },
    group: { display: 'flex', flexDirection: 'column', gap: 10 },
    groupTitle: { margin: 0, fontSize: 14, fontWeight: 600, paddingBottom: 6,
      borderBottom: '0.5px solid var(--dsw-alias-border-l2)' },
    row: { display: 'flex', flexDirection: 'column', gap: 4 },
    label: { fontSize: 13, fontWeight: 500 },
    hint: { fontSize: 12, color: c3, lineHeight: '18px', margin: 0 },
    input: { width: '100%', boxSizing: 'border-box', height: 34, padding: '0 10px',
      font: 'inherit', fontSize: 13, color: c, background: bg,
      border: `0.5px solid ${border}`, borderRadius: 'var(--dsw-radius-md)', outline: 'none' },
    boolRow: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 },
    footer: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 },
    btn: { font: 'inherit', fontSize: 13, cursor: 'pointer', padding: '6px 16px',
      borderRadius: 'var(--dsw-radius-md)', border: `0.5px solid ${border}`,
      background: bg, color: c },
    primary: { background: 'var(--dsw-alias-state-business-primary)',
      color: 'var(--dsw-alias-label-primary-foreground)', border: 'none' },
    status: { fontSize: 12, color: c3 },
    note: { fontSize: 12, color: c3, marginTop: 6 },
    // 接入信息面板
    card: { display: 'flex', flexDirection: 'column', gap: 8, padding: 12,
      border: `0.5px solid ${border}`, borderRadius: 'var(--dsw-radius-md)', background: bg },
    kv: { display: 'grid', gridTemplateColumns: '110px 1fr', gap: 6, fontSize: 12, lineHeight: '18px' },
    k: { color: c3 },
    v: { color: c, wordBreak: 'break-all' },
    pre: { margin: 0, font: 'inherit', fontSize: 12, lineHeight: '18px', color: c3,
      whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 220, overflow: 'auto' },
    ok: { fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-state-success-primary)' },
    bad: { fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-state-error-primary)' },
    ul: { margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: '21px', color: c },
    danger: { font: 'inherit', fontSize: 12, cursor: 'pointer', padding: '4px 10px',
      borderRadius: 'var(--dsw-radius-md)', border: `0.5px solid ${border}`,
      background: 'transparent', color: c },
    // 数据目录说明框
    dirBox: {
      marginTop: 8, padding: '10px 12px', borderRadius: 6,
      border: `1px solid ${border}`, background: bg,
    },
    // 重点速览框（设置页最顶部）
    keyBox: {
      marginTop: 4, marginBottom: 14, padding: '12px 14px', borderRadius: 8,
      border: `1px solid ${border}`, background: bg,
    },
    keyHead: { fontSize: 13, fontWeight: 700, color: c, margin: '0 0 8px' },
    keyList: { margin: 0, paddingLeft: 18 },
    keyItem: { fontSize: 12.5, color: c, lineHeight: 1.7, marginBottom: 4 },
    dirHead: { fontSize: 12, fontWeight: 600, color: c, margin: '0 0 6px' },
    dirLine: { display: 'flex', gap: 8, fontSize: 12, margin: '3px 0', alignItems: 'baseline' },
    dirK: { color: c3, flexShrink: 0, minWidth: 68 },
    dirV: { color: c, wordBreak: 'break-all' },
    code: {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      fontSize: 11, padding: '1px 5px', borderRadius: 4,
      background: 'var(--dsw-alias-bg-layer-2)', color: c,
      wordBreak: 'break-all',
    },
    pathBox: { marginTop: 6 },
  }
}

window.__ModuleLoader__.load({
  id: 'dsh-getbrain',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const S = styles()

    // ────────────────────────────────────────────────────────────────
    //  左侧边栏工作台（sidebar.panellist + main 两个 slot 配合）
    //
    //  依据 DSH 0.2.2 源码里的 slot 规格：
    //    sidebar.panellist (list, root)  注册图标按钮，选项 id/order/label，收到 {size, active}
    //    main (keyed, root)            注册主面板，key 必须与上面的 id 完全一致
    //    已占 key：conversation / plugin-manager / schedule
    //  官方定位：「A left-sidebar entry is navigation, not a second content area.
    //             Use it when the user needs a persistent place to reopen a feature.」
    //  —— 正是本场景。
    const PANEL_ID = 'getnote-workbench'

    /** 侧边栏图标（内联 SVG，尺寸跟 owner 给的 size 走）。 */
    function GetnoteIcon({ size = 20, active = false }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24',
        fill: 'none', stroke: 'currentColor',
        strokeWidth: active ? 2.2 : 1.8,
        strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': 'true',
        style: { display: 'block', opacity: active ? 1 : 0.78 },
      },
        h('rect', { x: 3, y: 4.5, width: 18, height: 16, rx: 2.5 }),
        h('path', { d: 'M3 9.5h18' }),
        h('path', { d: 'M7.5 13.5h6' }),
        h('path', { d: 'M7.5 17h9' }))
    }

    /**
     * 把一个「新标签」输入框里的内容，拆成「真正要新建的」与「已存在的」。
     *
     * 为何要单独抽出来：它是「新建标签」唯一有判断逻辑的地方，
     * 抽成纯函数才能写单元测试（面板在渲染时不会发请求，测不到）。
     *
     * 支持逗号/中文逗号分隔，并自动去重。保留用户输入的先后顺序。
     */
    function splitNewTags(raw, existingNames) {
      const wanted = String(raw || '')
        .split(/[,，]/).map((x) => x.trim()).filter(Boolean)
      const existing = new Set(existingNames || [])
      const needed = []
      const skipped = []
      const seen = new Set()
      for (const n of wanted) {
        if (seen.has(n)) continue
        seen.add(n)
        if (existing.has(n)) skipped.push(n)
        else needed.push(n)
      }
      return { needed, skipped }
    }

    /**
     * 主工作台。
     *
     * 数据来源：Host 侧 GET /plugins/getnote/summary
     *  —— 纯本地文件扫描（data/current/*.md 头部元数据），**不调 API、不耗配额**。
     *  这样即使凭据失效/断网，面板依然能显示本地镜像的真实状况。
     */
    function GetnoteWorkbench(props) {
      const t = (props && props.t) || (() => '')
      const T = (k, fb) => {
        try { const v = t(k); return (v && v !== k) ? v : fb } catch { return fb }
      }
      // 默认落地在「整理笔记」（使用频次最高的那个），不是事后页。
      const [view, setView] = React.useState('organize')
      // 「整理笔记」页内的分段控件：course=按课程合并、kb=按知识库整理、ai=AI 帮我想。
      // 为何放一级内部而不占一级入口：三者展示的是同一批对象的不同切法，
      // 按规则应该用分段控件而不是并列页签（Apple HIG / M3）。
      const [sub, setSub] = React.useState('course')
      // 「现状与日志」页内的分段控件：now=笔记现状、log=执行日志。
      const [subSt, setSubSt] = React.useState('now')
      const [sum, setSum] = React.useState({ phase: 'loading' })
      const [inv, setInv] = React.useState({ phase: 'loading' })
      // 按课程整理：得到课程 → 书（《》）→ 讲（链接 id）。纯本地聚合。
      const [cg, setCg] = React.useState({ phase: 'idle' })
      const [cgQ, setCgQ] = React.useState('')
      const [cgOpen, setCgOpen] = React.useState(new Set())
      const [cgBusy, setCgBusy] = React.useState(false)
      const [cgResult, setCgResult] = React.useState(null)
      // 正在处理哪一讲（存它的 url）。
      //
      // 为何需要它：合并的预览原来只渲染在页面**底部**的
      // 「生成归档计划」卡片里，而用户在树中间点按钮——
      // 点完界面看上去没任何变化（用户反馈「点了没反应」就是这么来的）。
      // 现在用它把状态与结果**就地展开在那一讲下面**。
      const [cgActive, setCgActive] = React.useState('')
      // 二次确认：记下正在等「再点一次」的那一讲（合并会得到新 id，不能一下就写）
      const [cgArmed, setCgArmed] = React.useState('')
      // 标签视图：与「按知识库」互斥。数据来自 tag-stats（本地聚合）。
      const [tagView, setTagView] = React.useState(false)
      const [tagStats, setTagStats] = React.useState({ phase: 'idle' })
      const [tagOpen, setTagOpen] = React.useState(new Set())
      // 834 个标签全是单层、541 个只挂 1 条笔记 —— 平铺根本翻不到。
      // 所以标签视图必须有：搜索、按用量排序、只显有分量的、展开全部。
      const [tagQ, setTagQ] = React.useState('')
      const [tagMin, setTagMin] = React.useState(2)
      const [tagExpandAll, setTagExpandAll] = React.useState(false)
      // 新建标签的挂靠笔记 id（平台无独立建标签接口，必须挂到一条笔记上）
      const [createAnchor, setCreateAnchor] = React.useState('')
      const [tmFromTag, setTmFromTag] = React.useState('')
      const [tmToTag, setTmToTag] = React.useState('')
      const [tmBusy, setTmBusy] = React.useState(false)
      const [tmResult, setTmResult] = React.useState(null)
      // AI 建议：面板出指令 → 用户粘给 AI → AI 回清单 → 生成计划
      const [aiAdvice, setAiAdvice] = React.useState('')
      const [aiAdviceBusy, setAiAdviceBusy] = React.useState(false)
      const [aiAdviceResult, setAiAdviceResult] = React.useState(null)
      const [aiPrune, setAiPrune] = React.useState(false)
      const [plan, setPlan] = React.useState({ data: null })
      const [log, setLog] = React.useState({ lines: [] })
      // 树的展开状态：用 Set 存 key，分三层（知识库 / 目录 / 书）
      const [openKb, setOpenKb] = React.useState(new Set())
      const [openCourse, setOpenCourse] = React.useState(new Set())
      const [openBook, setOpenBook] = React.useState(new Set())
      const [sel, setSel] = React.useState(new Set())
      // 不再提供拖拽（见 renderStructure 的说明）：移动统一走勾选栏的「移动」。

      // 电子书书架默认收起：111 个自动生成的架子把真知识库（11 个）埋了
      const [showShelf, setShowShelf] = React.useState(false)
      const [showUnknown, setShowUnknown] = React.useState(false)
      // 自动归类的计划预览（跟手工选的 plan 分开存，因为两套动作完全不同）
      const [autoPlan, setAutoPlan] = React.useState({ phase: 'idle' })
      // 进「确认执行」页时拉一次撤销列表。
      // 不放在这里用 useEffect：loadUndos 定义在后面（TDZ），
      // 所以另在 loadUndos 之后挂一个 effect。
      // 拉一次统计；失败也要能看见失败原因，不要默默空白
      React.useEffect(() => {
        let alive = true
        const load = async () => {
          try {
            const r = await fetch('/plugins/getnote/summary', { credentials: 'same-origin' })
            const d = await r.json()
            if (alive) setSum(d && d.ok ? { phase: 'ready', data: d } : { phase: 'error', error: (d && d.error) || ('HTTP ' + r.status) })
          } catch (e) {
            if (alive) setSum({ phase: 'error', error: String((e && e.message) || e) })
          }
        }
        load()
        return () => { alive = false }
      }, [])

      // 按课程整理：扫 4000+ 文件头，只在首次进页时拉。
      const loadCourseGroups = React.useCallback(async () => {
        setCg({ phase: 'loading' })
        try {
          const r = await fetch('/plugins/getnote/lecture-groups', { credentials: 'same-origin' })
          const d = await r.json()
          setCg(d && d.ok ? { phase: 'ready', data: d }
            : { phase: 'error', error: (d && d.error) || ('HTTP ' + r.status) })
        } catch (e) {
          setCg({ phase: 'error', error: String((e && e.message) || e) })
        }
      }, [])

      // 生成归档计划（不执行）：把选定课程/书的旧划线移入「待清理」。
      const runCourseArchive = React.useCallback(async (payload) => {
        setCgBusy(true); setCgResult(null)
        try {
          const r = await fetch('/plugins/getnote/lecture-archive', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            credentials: 'same-origin', body: JSON.stringify(payload),
          })
          const d = await r.json()
          setCgResult(d)
          if (d && d.ok && d.planPath) setView('apply')
        } catch (e) {
          setCgResult({ ok: false, error: String((e && e.message) || e) })
        } finally { setCgBusy(false) }
      }, [])

      // 合并一讲：先干跑，把预览存在 cgResult 里；用户再点一次才真写。
      // 为何两次：合并会得到**全新的 note_id**，旧引用会断，不能一键就写。
      const mergeLecture = React.useCallback(async (it) => {
        const ids = (it && it.ids) || []
        if (ids.length < 2) return
        const armed = cgArmed === it.url
        // 立刻把「正在处理这一讲」标出来：就地给反馈，别让用户以为没点上。
        setCgActive(it.url)
        setCgBusy(true); setCgResult(null)
        try {
          const r = await fetch('/plugins/getnote/lecture-merge', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({
              noteIds: ids, title: it.title,
              dryRun: !armed, acknowledged: armed,
            }),
          })
          const d = await r.json()
          setCgResult({ ...d, lectureTitle: it.title, lectureUrl: it.url })
          if (d && d.ok && d.dryRun) {
            // 干跑成功 → 进入「再点一次确认」
            setCgArmed(it.url)
          } else if (d && d.ok && !d.dryRun) {
            setCgArmed('')
            setCgActive('')
            // 刷新列表，让这一讲变成「已合并」
            loadCourseGroups()
          }
        } catch (e) {
          setCgResult({ ok: false, error: String((e && e.message) || e) })
        } finally { setCgBusy(false) }
      }, [cgArmed, loadCourseGroups])

      // 取消：把就地展开的面板收起来（不发任何请求）。
      const clearLectureMerge = React.useCallback(() => {
        setCgActive('')
        setCgArmed('')
        setCgResult(null)
      }, [])

      // 标签聚合：只在进「标签」视图时拉（扫 4000+ 文件，不便宜）
      const loadTagStats = React.useCallback(async () => {
        setTagStats({ phase: 'loading' })
        try {
          const r = await fetch('/plugins/getnote/tag-stats?sep=' + encodeURIComponent('/'),
            { credentials: 'same-origin' })
          const d = await r.json()
          setTagStats(d && d.ok ? { phase: 'ready', data: d }
            : { phase: 'error', error: (d && d.error) || ('HTTP ' + r.status) })
        } catch (e) {
          setTagStats({ phase: 'error', error: String((e && e.message) || e) })
        }
      }, [])

      // 层级清单：只在第一次进「归整笔记」时拉（扫描 4000+ 文件，不便宜）
      // 目录层口径固定为「每条笔记只归第一个内容标签」（唯一），不再提供「取全部标签」：
      // 实测 26% 的笔记有 2 个以上内容标签，挂全部会让同一条笔记出现在多个分支，反而看不准。
      const loadInv = React.useCallback(async () => {
        setInv({ phase: 'loading' })
        try {
          const qs = '?refresh=1'
          const r = await fetch('/plugins/getnote/inventory' + qs, { credentials: 'same-origin' })
          const d = await r.json()
          setInv(d && d.ok ? { phase: 'ready', data: d } : { phase: 'error', error: (d && d.error) || ('HTTP ' + r.status) })
        } catch (e) {
          setInv({ phase: 'error', error: String((e && e.message) || e) })
        }
      }, [])

      // 日志：每次进「执行日志」都重新拉（日志随时在长，缓存没意义）
      const loadLog = React.useCallback(async () => {
        setLog({ phase: 'loading', lines: [] })
        try {
          const r = await fetch('/plugins/getnote/log?lines=200', { credentials: 'same-origin' })
          const d = await r.json()
          setLog(d && d.ok
            ? { phase: 'ready', lines: d.lines || [], file: d.file, total: d.total }
            : { phase: 'error', lines: [], error: (d && d.error) || ('HTTP ' + r.status) })
        } catch (e) {
          setLog({ phase: 'error', lines: [], error: String((e && e.message) || e) })
        }
      }, [])

      // ── 知识管理体检：ID 表 + 工作内容提纯包 ──
      // 两个都是纯本地、不耗配额，所以进「笔记现状」页时拉一次就行。
      // 为何合在一起：它们回答同一个问题「这个库能不能拿给 AI 用」。
      const [pkm, setPkm] = React.useState({ phase: 'idle', brief: null, ids: null, error: null })
      const loadPkm = React.useCallback(async () => {
        setPkm({ phase: 'loading', brief: null, ids: null, personas: null, error: null })
        try {
          const [rb, ri, rp] = await Promise.all([
            fetch('/plugins/getnote/brief?top=8&recent=6', { credentials: 'same-origin' }),
            fetch('/plugins/getnote/ids', { credentials: 'same-origin' }),
            // 归属盘点也要扫一遍镜像（约 2 秒），失败不该拖垮整个诊断块：
            // brief / ids 拿得到就先显示，归属这一块单独降级。
            fetch('/plugins/getnote/personas', { credentials: 'same-origin' })
              .catch(() => null),
          ])
          const [jb, ji] = await Promise.all([rb.json(), ri.json()])
          if (!jb || !jb.ok || !ji || !ji.ok) {
            throw new Error((jb && jb.error) || (ji && ji.error) || '读取失败')
          }
          let pers = null
          try {
            const jp = rp ? await rp.json() : null
            if (jp && jp.ok) pers = jp.data
          } catch (e2) { pers = null }
          setPkm({ phase: 'ready', brief: jb.data, ids: ji.data, personas: pers,
            error: null, reload: loadPkm })
        } catch (e) {
          setPkm({ phase: 'error', brief: null, ids: null, personas: null,
            error: String((e && e.message) || e) })
        }
      }, [])
      // 进「笔记现状」才拉：这是诊断信息，不是首屏必需。
      // 合并后它住在「现状与日志」的第 1 段（view='status' 且 subSt='now'）。
      React.useEffect(() => {
        if (view === 'status' && subSt === 'now' && pkm.phase === 'idle') loadPkm()
      }, [view, subSt, pkm.phase, loadPkm])

      // ── 本地检索 / 发布 ──
      // 检索走本地 sqlite 索引（/find），不联网、不耗配额，所以可以边打字边搜。
      // 但每次输入都发请求会打爆宿主，所以加 300ms 防抖。
      const [srch, setSrch] = React.useState({
        q: '', kb: '', owner: '', phase: 'idle', hits: [], count: 0, error: null, note: '',
      })
      const srchSeq = React.useRef(0)
      const runFind = React.useCallback(async (q, kb, owner) => {
        const query = String(q || '').trim()
        const own = String(owner || '').trim()
        if (!query) {
          setSrch({ q: '', kb: kb || '', owner: own, phase: 'idle', hits: [], count: 0,
            error: null, note: '' })
          return
        }
        // 用序号挡掉「先发的请求后返回」导致的旧结果覆盖新结果
        const seq = ++srchSeq.current
        setSrch((x) => ({ ...x, q: query, kb: kb || '', owner: own,
          phase: 'loading', error: null }))
        try {
          const qs = new URLSearchParams({ q: query, limit: '20' })
          if (kb) qs.set('kb', kb)
          if (own) qs.set('owner', own)
          const r = await fetch('/plugins/getnote/find?' + qs.toString(),
            { credentials: 'same-origin' })
          const j = await r.json()
          if (seq !== srchSeq.current) return
          if (!j || !j.ok) {
            // 没建索引是「还没准备」，不是出错 —— 要给出下一步动作
            setSrch({ q: query, kb: kb || '', owner: own,
              phase: j && j.needIndex ? 'needIndex' : 'error',
              hits: [], count: 0, error: (j && (j.error || j.hint)) || '检索失败', note: '' })
            return
          }
          const d = j.data || {}
          setSrch({ q: query, kb: kb || '', owner: own, phase: 'ready',
            hits: d.hits || [], count: d.count || 0, error: null, note: '' })
        } catch (e) {
          if (seq !== srchSeq.current) return
          setSrch({ q: query, kb: kb || '', owner: own, phase: 'error',
            hits: [], count: 0, error: String((e && e.message) || e), note: '' })
        }
      }, [])

      // 防抖：输入框每敲一个字都进 state，但只在停下 300ms 后才真的查
      React.useEffect(() => {
        if (srch.phase === 'idle') return
        const t = setTimeout(() => { runFind(srch.q, srch.kb, srch.owner) }, 300)
        return () => clearTimeout(t)
        // 只跟 q / kb / owner 走；phase 变化不该重新触发
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [srch.q, srch.kb, srch.owner])

      const [pub, setPub] = React.useState({ phase: 'idle', dir: '', msg: '', error: null })
      const runIndex = React.useCallback(async () => {
        setSrch((x) => ({ ...x, note: '正在建索引，全量约需 40 秒…' }))
        try {
          const r = await fetch('/plugins/getnote/index', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json' }, body: '{}',
          })
          const j = await r.json()
          if (!j || !j.ok) throw new Error((j && j.error) || '建索引失败')
          // gn.py 的第一行是「已建索引：路径」，第二行才是统计
          const line = String(j.output || '').split('\n').find((s) => s.includes('新增'))
          setSrch((x) => ({ ...x, note: line || '索引已更新' }))
          if (srch.q) runFind(srch.q, srch.kb, srch.owner)
        } catch (e) {
          setSrch((x) => ({ ...x, note: '建索引失败：' + String((e && e.message) || e) }))
        }
      }, [srch.q, srch.kb, srch.owner, runFind])

      const runPublish = React.useCallback(async (kb) => {
        const name = String(kb || '').trim()
        if (!name) {
          setPub({ phase: 'error', dir: '', msg: '先选一个知识库', error: '要选库' })
          return
        }
        setPub({ phase: 'loading', dir: '', msg: '', error: null })
        try {
          const r = await fetch('/plugins/getnote/publish', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ kb: name }),
          })
          const j = await r.json()
          if (!j || !j.ok) throw new Error((j && j.error) || '发布失败')
          const line = String(j.output || '').split('\n').find((s) => s.includes('篇 ·'))
          setPub({ phase: 'ready', dir: j.dir || '', msg: line || '已导出', error: null })
        } catch (e) {
          setPub({ phase: 'error', dir: '', msg: '', error: String((e && e.message) || e) })
        }
      }, [])


      // 切到某个子视图时才补拉它的数据：首屏只拉当前段，
      // 避免一进面板就打 4 个本地扫描。
      //
      // 合并页签后，这里的判断要跟着变成「一级入口 + 分段」两条件，
      // 否则新页面永远不触发加载（表面上是转了、结果是空白）。
      React.useEffect(() => {
        const onKb = view === 'organize' && sub === 'kb'
        const onCourse = view === 'organize' && sub === 'course'
        if (onKb && inv.phase === 'loading' && !inv.__tried) {
          setInv((x) => ({ ...x, __tried: true }))
          loadInv()
        }
        if (view === 'status' && subSt === 'log' && log.phase === undefined) loadLog()
        // 按课程整理：首次进页时扫一次（扫 4000+ 文件头，不便宜）
        if (onCourse && cg.phase === 'idle') loadCourseGroups()
        // 标签视图：进「按知识库」且切到标签模式时拉聚合
        if (onKb && tagView && tagStats.phase === 'idle') loadTagStats()
      }, [view, sub, subSt, tagView, tagStats.phase, loadTagStats,
          loadInv, inv.phase, inv.__tried, cg.phase, loadCourseGroups, log.phase, loadLog])

      // 勾选「讲」→ 生成计划（纯本地，不发写请求）
      // 勾选「讲」→ 交给 Host 解析成 note_id 并生成计划（只写计划文件，不执行）
      const onPlan = React.useCallback(async (target) => {
        if (!target) return
        setPlan({ data: null, phase: 'building' })
        setView('apply')
        try {
          const r = await fetch('/plugins/getnote/plan', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            // #untopiced 只是界面上的合成行，不是真实层级名。
            // 直接传下去会解析不到任何笔记（服务端叫「(未归知识库)」）。
            // 在这里翻译成真实前缀，界面就能用「选整行」代替「展开 2055 条再一个个勾」。
            body: JSON.stringify({
              // 拖拽落点时用 dropPaths（单个层级），否则用当前勾选。
              // 不合并两者：拖拽后如果再叠加上老勾选，用户会莫名多归一批笔记。
              paths: (target.dropPaths && target.dropPaths.length
                ? target.dropPaths
                : [...sel])
                .map((p) => p === '#untopiced' ? '(未归知识库)' : p),
              target: target.dropPaths
                ? { kind: 'kb', topicName: target.topicName }
                : target,
            }),
          })
          const d = await r.json()
          setPlan(d && d.ok
            ? { data: d.plan, planPath: d.planPath, phase: 'ready', source: 'manual' }
            : { data: null, phase: 'error', error: (d && d.error) || ('HTTP ' + r.status) })
        } catch (e) {
          setPlan({ data: null, phase: 'error', error: String((e && e.message) || e) })
        }
      }, [sel])

      // 执行：先干跑，再真写（双点确认）。
      // planPath 必须能分开带：手工计划写 plan.pending.json，自动归类写
      // plan.classify.json。不分开的话，在自动归类页点干跑会跑去执行上一份手工计划，
      // 而界面显示的是新摘要 —— 这是最危险的一种错（看起来对，改的不是这批）。
      const [armed, setArmed] = React.useState(false)
      const [busy, setBusy] = React.useState(false)
      const [result, setResult] = React.useState(null)
      // 撤销列表必须定义在 runApply 之前：
      // runApply 真写成功后会调 setUndos 刷新，若状态在它后面声明（const），
      // 就是 TDZ —— 而函数的闭包要到点击时才求值，所以会变成“一点真写就报错”。
      const [undos, setUndos] = React.useState({ phase: 'idle', list: [] })
      const runApply = React.useCallback(async (dry, planPath) => {
        if (busy) return
        setBusy(true)
        setResult(null)
        try {
          const r = await fetch('/plugins/getnote/apply', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ confirm: 'APPLY', dryRun: dry,
              planPath: planPath || undefined }),
          })
          const d = await r.json()
          setResult(d)
          setResult(d)
          if (!dry && d && d.ok) {
            setArmed(false)
            // 真写成功后必须立刻刷新撤销列表：
            // 否则用户刚写完就去看，会以为“没有可回退的”，不敢真写。
            setUndos({ phase: 'idle', list: [] })
          }
        } catch (e) {
          setResult({ ok: false, error: String((e && e.message) || e) })
        } finally {
          setBusy(false)
        }
      }, [busy])

      // 「生成调整计划」需要先选一个目标（哪个知识库 / 哪个标签）
      const [targetKind, setTargetKind] = React.useState('kb')
      const [topicId, setTopicId] = React.useState('')
      const [tagName, setTagName] = React.useState('')
      // 「＋ 新建知识库」时手填的名字。单独一个状态，因为下拉框的 value
      // 要保留 '__new__' 这个哨兵值，不能把库名塞回 topicId。
      const [newKbName, setNewKbName] = React.useState('')
      const onPlanMenu = React.useCallback(() => {
        let target
        if (targetKind === 'kb') {
          if (!topicId) return
          if (topicId === '__new__') {
            // 新建：交给后端 kb_ensure（同名复用，幂等），不需要人知道 id
            const nm = newKbName.trim()
            if (!nm) return
            target = { kind: 'kb', topicName: nm }
          } else if (topicId.startsWith('name:')) {
            // 清单里没拿到 id 的库（scope 未缓存）——按名字归，同样不需要 id
            target = { kind: 'kb', topicName: topicId.slice(5) }
          } else {
            target = { kind: 'kb', topicId: topicId.trim() }
          }
        } else {
          target = { kind: 'tag', tag: tagName.trim() }
          if (!target.tag) return
        }
        onPlan(target)
      }, [targetKind, topicId, tagName, newKbName, onPlan])

      // 撤销批次列表
      const [undoResult, setUndoResult] = React.useState(null)
      const loadUndos = React.useCallback(async () => {
        setUndos({ phase: 'loading', list: [] })
        try {
          const r = await fetch('/plugins/getnote/undos', { credentials: 'same-origin' })
          const d = await r.json()
          setUndos(d && d.ok
            ? { phase: 'ready', list: d.undos || [] }
            : { phase: 'error', list: [], error: (d && d.error) || ('HTTP ' + r.status) })
        } catch (e) {
          setUndos({ phase: 'error', list: [], error: String((e && e.message) || e) })
        }
      }, [])

      const [undoBusy, setUndoBusy] = React.useState(false)
      const [undoArmed, setUndoArmed] = React.useState(null)
      const onUndo = React.useCallback(async (undoPath, dry) => {
        setUndoResult(null)
        setUndoBusy(true)
        try {
          const r = await fetch('/plugins/getnote/undo', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ confirm: 'UNDO', dryRun: dry, undoPath, allowLarge: true }),
          })
          const d = await r.json()
          setUndoResult(d)
          if (d && d.ok && !dry) loadUndos()
        } catch (e) {
          setUndoResult({ ok: false, error: String((e && e.message) || e) })
        } finally {
          setUndoBusy(false)
        }
      }, [loadUndos])

      // ── 删除区状态 ──────────────────────────────────────
      // 为何要一整套本地状态而不是复用 apply：删除不能混进批量计划，
      // 也不能默认干跑——它需要“展开、勾确认、先干跑、再真删”四步。
      const [delOpen, setDelOpen] = React.useState(false)
      // delIds：待删的 note_id 列表（从勾选带入，可多条）。
      // 不再要求手填 ID，也不再限一条——多选就是用来批量删的。
      const [delIds, setDelIds] = React.useState([])
      const [delAck, setDelAck] = React.useState(false)
      const [delResult, setDelResult] = React.useState(null)
      const [delBusy, setDelBusy] = React.useState(false)
      const [delArmed, setDelArmed] = React.useState(false)
      const [delSkipTrash, setDelSkipTrash] = React.useState(false)
      // 逐条删（干跑或真删）。一条失败不影响后面的，但会把失败原因列出来。
      const runDelete = React.useCallback(async (dry) => {
        if (delBusy || !delIds.length) return
        setDelBusy(true)
        setDelResult(null)
        const out = []
        try {
          for (const id of delIds) {
            const r = await fetch('/plugins/getnote/delete', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify({ confirm: 'DELETE', acknowledged: !!delAck,
                dryRun: dry, noteId: String(id), skipTrash: !!delSkipTrash }),
            })
            const d = await r.json()
            out.push({ id: String(id), ok: !!(d && d.ok), text: (d && (d.output || d.error)) || ('HTTP ' + r.status) })
          }
          setDelResult({ ok: out.every((x) => x.ok), output: out })
          if (out.every((x) => x.ok) && !dry) setDelArmed(false)
        } catch (e) {
          setDelResult({ ok: false, error: String((e && e.message) || e) })
        } finally {
          setDelBusy(false)
        }
      }, [delIds, delBusy, delAck, delSkipTrash])

      // 把树上勾的层级路径转成 note_id。
      // 为何必须做这一步：直接要求用户手填 19 位 note_id 等于没法用。
      const [delResolving, setDelResolving] = React.useState(false)
      const loadFromSel = React.useCallback(async (paths) => {
        if (!paths || !paths.length) return
        setDelResolving(true)
        setDelResult(null)
        try {
          const r = await fetch('/plugins/getnote/resolve', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ paths }),
          })
          const d = await r.json()
          if (!d || !d.ok) {
            setDelResult({ ok: false, error: (d && d.error) || ('HTTP ' + r.status) })
            return
          }
          const ids = d.noteIds || []
          if (!ids.length) {
            setDelResult({ ok: false, error: '选中的层级下没有任何笔记' })
            return
          }
          setDelArmed(false)
          // 多条也全部带入：删除区会把它们列出来逐条删。
          setDelIds(ids.map(String))
          setDelResult({ ok: true,
            output: '已从勾选带入 ' + ids.length + ' 条笔记（最多显示前 10 个）：'
              + ids.slice(0, 10).join(', ') + (ids.length > 10 ? ' …' : '') })
          setDelArmed(false)
        } catch (e) {
          setDelResult({ ok: false, error: String((e && e.message) || e) })
        } finally {
          setDelResolving(false)
        }
      }, [])

      // 从勾选直接点「删除」：展开删除区 + 把勾选解析成 note_id（与删除区原本的行为一致）。
      const delPickFromSel = React.useCallback(() => {
        setDelOpen(true)
        loadFromSel(Array.from(sel))
      }, [sel, loadFromSel])

      // ── 笔记正文预览（纯本地读镜像，不联网）──────────────
      // ── 笔记正文预览（纯本地读镜像，不联网）──────────────
      // notes：已加载的笔记数组（勾几个就预览几个）。
      // 为何不用单条：用户要求「勾选多个就预览多个」，一条条卡片列出来。
      const [preview, setPreview] = React.useState({ phase: 'idle', notes: [], error: '' })
      const loadPreviewInto = React.useCallback(async (noteId, list) => {
        const id = String(noteId || '').trim()
        if (!/^\d{6,}$/.test(id)) return list || []
        try {
          const r = await fetch('/plugins/getnote/note-preview?noteId=' + encodeURIComponent(id),
            { credentials: 'same-origin' })
          const d = await r.json()
          if (d && d.ok) {
            const arr = list || []
            // 同一个 id 不重复加（取消再勾回来时会重现）
            return arr.some((x) => String(x.note_id) === id) ? arr : arr.concat([d.note])
          }
          return list || []
        } catch {
          return list || []
        }
      }, [])
      // 清掉预览（不碰勾选，只关预览区）。
      const clearPreview = React.useCallback(() => {
        setPreview({ phase: 'idle', notes: [], error: '' })
      }, [])
      // 加载一条（供「讲」行里的预览按钮用）：追加到现有列表。
      const loadPreview = React.useCallback(async (noteId) => {
        const id = String(noteId || '').trim()
        if (!/^\d{6,}$/.test(id)) return
        setPreview((p) => ({ phase: 'loading', notes: p.notes || [], error: '' }))
        const arr = await loadPreviewInto(id, [])
        setPreview(arr.length
          ? { phase: 'ready', notes: arr, error: '' }
          : { phase: 'error', notes: [], error: '镜像里没有笔记 ' + id })
      }, [loadPreviewInto])
      // 从勾选预览：勾了几个就预览几条。
      const previewFromSel = React.useCallback(async () => {
        const paths = Array.from(sel)
        if (!paths.length) return
        setPreview((p) => ({ phase: 'loading', notes: p.notes || [], error: '' }))
        try {
          const r = await fetch('/plugins/getnote/resolve', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            credentials: 'same-origin', body: JSON.stringify({ paths }),
          })
          const d = await r.json()
          const ids = (d && d.noteIds) || []
          if (!ids.length) {
            setPreview({ phase: 'error', notes: [], error: '选中的层级下没有笔记' })
            return
          }
          // 勾几个就预览几个：逐条读本地镜像，全部读完再一次性展示。
          // 上限 20 条：勾整个库时会解析出上千条，全读会把界面卡死。
          const want = ids.slice(0, 20)
          let arr = []
          for (const id of want) {
            arr = await loadPreviewInto(String(id), arr)
          }
          setPreview(arr.length
            ? { phase: 'ready', notes: arr,
                error: ids.length > want.length ? ('只预览前 20 条（共 ' + ids.length + ' 条）') : '' }
            : { phase: 'error', notes: [], error: '这些层级下都没读到笔记' })
        } catch (e) {
          setPreview({ phase: 'error', notes: [], error: String((e && e.message) || e) })
        }
      }, [sel, loadPreviewInto])

      // 勾选后直接预览这一层下的笔记（不用先点「预览」）。
      const previewKey = React.useCallback(async (key) => {
        if (!key) return
        setPreview({ phase: 'loading', notes: [], error: '' })
        try {
          const r = await fetch('/plugins/getnote/resolve', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            credentials: 'same-origin', body: JSON.stringify({ paths: [key] }),
          })
          const d = await r.json()
          const ids = (d && d.noteIds) || []
          if (!ids.length) {
            setPreview({ phase: 'error', notes: [], error: '这一层下没有笔记' })
            return
          }
          // 点哪个看哪个：只取这一层的第一条。
          const arr = await loadPreviewInto(String(ids[0]), [])
          setPreview(arr.length
            ? { phase: 'ready', notes: arr, error: '' }
            : { phase: 'error', notes: [], error: '这一层下都没读到笔记' })
        } catch (e) {
          setPreview({ phase: 'error', notes: [], error: String((e && e.message) || e) })
        }
      }, [loadPreviewInto])


      // ── 合并区状态 ──────────────────────────────────────
      // 与删除分开：合并**不删任何东西**，只新建一条。风险点不同（新 note_id 会断旧引用），
      // 所以给的是「我知道会得到新 ID」而不是「不可恢复」。
      const [mgOpen, setMgOpen] = React.useState(false)
      const [mgAck, setMgAck] = React.useState(false)
      const [mgTitle, setMgTitle] = React.useState('')
      const [mgResult, setMgResult] = React.useState(null)
      const [mgBusy, setMgBusy] = React.useState(false)
      const [mgArmed, setMgArmed] = React.useState(false)
      const [mgIds, setMgIds] = React.useState([])
      const runMerge = React.useCallback(async (dry, ids) => {
        const list = (ids || []).filter(Boolean)
        if (mgBusy) return
        if (list.length < 2) {
          setMgResult({ ok: false, error: '合并至少要选两条笔记' })
          return
        }
        setMgBusy(true)
        setMgResult(null)
        try {
          const r = await fetch('/plugins/getnote/merge', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            // 和服务端一致：勾框不勾就不发，别写死 true
            body: JSON.stringify({ confirm: 'MERGE', acknowledged: !!mgAck,
              dryRun: dry, noteIds: list, title: mgTitle || undefined }),
          })
          const d = await r.json()
          setMgResult(d)
          if (d && d.ok && !dry) { setMgArmed(false); setMgAck(false) }
        } catch (e) {
          setMgResult({ ok: false, error: String((e && e.message) || e) })
        } finally {
          setMgBusy(false)
        }
      }, [mgBusy, mgAck, mgTitle])
      // 用当前勾选作合并源：合并可以多条（与删除不同），直接拿来用
      const mergeFromSel = React.useCallback(() => {
        const paths = Array.from(sel)
        if (!paths.length) {
          setMgResult({ ok: false, error: '没有勾选任何东西' })
          return
        }
        // 从勾选直接点「合并」：先把合并区展开，否则用户看不到反馈。
        setMgOpen(true)
        setMgResult(null)
        fetch('/plugins/getnote/resolve', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ paths }),
        }).then((r) => r.json()).then((d) => {
          if (!d || !d.ok) throw new Error((d && d.error) || 'resolve 失败')
          const ids = d.noteIds || []
          if (ids.length < 2) {
            setMgResult({ ok: false,
              error: '这次只解析出 ' + ids.length + ' 条笔记，合并不了（至少 2 条）。'
                + '可以把范围勾大一点（如整本书或整个目录）。' })
            return
          }
          setMgIds(ids.map(String))
          setMgArmed(false)
          setMgResult({ ok: true, output: T('mgBrought', '已带入 ') + ids.length + T('mgBroughtUnit', ' 条笔记作为合并源') })
        }).catch((e) => {
          setMgResult({ ok: false, error: String((e && e.message) || e) })
        })
      }, [sel, T])
      // 真写成功后、或每次进「确认执行」页，都要刷新可撤销列表：
      // 刚写的批次必须马上出现，否则用户以为无法回退。
      React.useEffect(() => {
        if (view === 'apply' && undos.phase === 'idle') loadUndos()
      }, [view, undos.phase, loadUndos])
      // —— AI 动作（发芽/审问/连线）——
      // 状态分三块：提示词与按钮（aiData）、素材包（pack）、当前选中动作。
      // 为何分开：提示词可以改完不取素材；素材包也可以对多个动作复用。
      const [aiData, setAiData] = React.useState(null)
      const [aiNoteId, setAiNoteId] = React.useState('')
      const [pack, setPack] = React.useState(null)
      const [packBusy, setPackBusy] = React.useState(false)
      const [packError, setPackError] = React.useState('')
      const [sprout, setSprout] = React.useState(null)
      const [sproutBusy, setSproutBusy] = React.useState(false)
      const [activeAction, setActiveAction] = React.useState('')
      const [payload, setPayload] = React.useState('')

      // ── 讲内笔记（v2.12.0）──────────────────────────────
      // 为何要：「讲」下平均 6.5 条笔记，光看条数拿不到 note_id；而「AI 动作」
      // 与「删除」都要一个具体 ID。展开到笔记层、每条给一个「复制 ID」，
      // 才能从根上去掉「手填 19 位数字」这一步。
      const [lecOpen, setLecOpen] = React.useState(new Set())
      const [lecNotes, setLecNotes] = React.useState({})
      const loadLecNotes = React.useCallback(async (key, query) => {
        setLecNotes((m) => ({ ...m, [key]: { phase: 'loading', notes: [] } }))
        try {
          const qs = new URLSearchParams(query)
          const r = await fetch('/plugins/getnote/lecture-notes?' + qs.toString(),
            { credentials: 'same-origin' })
          const d = await r.json()
          setLecNotes((m) => ({ ...m, [key]: d && d.ok
            ? { phase: 'ready', notes: d.notes || [] }
            : { phase: 'error', error: (d && d.error) || ('HTTP ' + r.status) } }))
        } catch (e) {
          setLecNotes((m) => ({ ...m, [key]:
            { phase: 'error', error: String((e && e.message) || e) } }))
        }
      }, [])
      // 不在 setState 的 updater 里调 loadLecNotes：updater 可能被调两次，
      // 那会发两次请求（本地接口无所谓，但习惯要正）。
      const toggleLec = React.useCallback((key, query) => {
        const willOpen = !lecOpen.has(key)
        const next = new Set(lecOpen)
        if (willOpen) next.add(key); else next.delete(key)
        setLecOpen(next)
        const cur = lecNotes[key]
        if (willOpen && (!cur || cur.phase !== 'ready')) loadLecNotes(key, query)
      }, [lecOpen, lecNotes, loadLecNotes])

      // ── 复制 ID 的反馈（复制成功只在按钮上亮一下，不弹窗）──────
      const [copiedKey, setCopiedKey] = React.useState('')
      const copyText = React.useCallback(async (text, key) => {
        const ok = await copyTextRaw(text,
          T('copyFallback', '已选中，请按 Ctrl+C 复制（浏览器拒绝了直接写剪贴板）'))
        setCopiedKey(ok ? String(key == null ? 'x' : key) : '')
        return ok
      }, [T])

      // ── AI 页：从「分类调整」带入（不再手填 ID）─────────────
      const [aiPick, setAiPick] = React.useState({ phase: 'idle', notes: [], error: '' })
      const aiPickFromTree = React.useCallback(async () => {
        const paths = Array.from(sel)
        if (!paths.length) {
          setAiPick({ phase: 'error', error: T('aiPickNone', '「分类调整」里没有勾选任何东西。') })
          return
        }
        setAiPick({ phase: 'loading', notes: [], error: '' })
        try {
          const r = await fetch('/plugins/getnote/resolve', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ paths }),
          })
          const d = await r.json()
          if (!d || !d.ok) throw new Error((d && d.error) || ('HTTP ' + r.status))
          const titles = d.titles || {}
          const notes = (d.noteIds || []).map((id) =>
            ({ note_id: String(id), title: titles[String(id)] || '' }))
          if (!notes.length) {
            setAiPick({ phase: 'error', error: T('aiPickNone', '「分类调整」里没有勾选任何东西。') })
            return
          }
          setAiPick({ phase: 'ready', notes, error: '' })
        } catch (e) {
          setAiPick({ phase: 'error', error: String((e && e.message) || e) })
        }
      }, [sel, T])

      const loadAI = React.useCallback(async () => {
        try {
          const r = await fetch('/plugins/getnote/ai', { credentials: 'same-origin' })
          const d = await r.json()
          if (d && d.ok) setAiData(d)
        } catch { /* 取不到就留空，不阻断页面 */ }
      }, [])

      // 进 AI 页时拉一次提示词：用户在文件里改过，也要能立即看到最新版。
      // 放在 loadAI 定义之后，否则会引用到尚未初始化的 const（TDZ）。
      React.useEffect(() => {
        // AI 已降为「整理笔记」的第三段，所以判「一级入口 + 分段」。
        if (view === 'organize' && sub === 'ai' && !aiData) loadAI()
      }, [view, sub, aiData, loadAI])

      const loadPack = React.useCallback(async () => {
        if (!/^\d{6,}$/.test(aiNoteId)) return
        setPackBusy(true); setPackError(''); setPack(null); setPayload('')
        try {
          const r = await fetch('/plugins/getnote/context-pack', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ noteId: aiNoteId }),
          })
          const d = await r.json()
          if (d && d.ok) setPack(d)
          else setPackError((d && d.error) || ('HTTP ' + r.status))
        } catch (e) {
          setPackError(String((e && e.message) || e))
        } finally {
          setPackBusy(false)
        }
      }, [aiNoteId])

      const checkSprout = React.useCallback(async () => {
        if (!/^\d{6,}$/.test(aiNoteId)) return
        setSproutBusy(true)
        try {
          const r = await fetch('/plugins/getnote/sprout?noteId=' + encodeURIComponent(aiNoteId),
            { credentials: 'same-origin' })
          const d = await r.json()
          setSprout(d && d.ok
            ? { checked: true, hasSprout: !!d.hasSprout, data: d.sprout }
            : { checked: true, hasSprout: false, error: (d && d.error) || ('HTTP ' + r.status) })
        } catch (e) {
          setSprout({ checked: true, hasSprout: false, error: String((e && e.message) || e) })
        } finally {
          setSproutBusy(false)
        }
      }, [aiNoteId])

      // 拼「发给 AI 的内容」：提示词 + 素材包。
      // 为何不直接调模型：本插件是数据层，模型调用属于会话侧；
      // 而且把内容摊开给用户看，他才能判断这个提示词合不合适。
      const buildPayload = React.useCallback(() => {
        if (!pack || !pack.pack || !aiData) return
        const act = (aiData.actions || []).find((x) => x.id === activeAction)
        const promptText = act ? (aiData.prompts || {})[act.prompt] || '' : ''
        const pk = pack.pack
        const parts = [promptText, '', '---', ''
          , '【中心笔记】' + (pk.center.title || '')
          , '课程：' + (pk.center.course || '') + '　类型：' + (pk.center.type || '')
          , ''
          , pk.center.body || ''
        ]
        if ((pk.siblings || []).length) {
          parts.push('', '【同系列的其他讲】')
          pk.siblings.forEach((s, i) => {
            parts.push('', '(' + (i + 1) + ') ' + (s.title || ''), s.excerpt || '')
          })
        }
        if ((pk.related || []).length) {
          parts.push('', '【跨系列可能相关的段落】')
          pk.related.forEach((r, i) => {
            parts.push('', '(' + (i + 1) + ') [' + (r.course || '') + '] ' + (r.title || '')
              , '命中：' + (r.matched || []).join(' / '), r.excerpt || '')
          })
        }
        setPayload(parts.join('\n'))
      }, [pack, aiData, activeAction])

      const copyPayload = React.useCallback(async () => {
        await copyTextRaw(payload, T('copyFallback', '已选中全部文字，请按 Ctrl+C 复制（浏览器拒绝了直接写剪贴板）'))
      }, [payload, T])

      // 一键生成自动归类计划：只写计划文件，不发写请求。
      // 为何要这个：2055 条没归库，靠手勾「讲」是几百次点击，不可能完成。
      // 但仍然不能在浏览器里自己算——必须先看计划，再确认，才 apply。
      const onAutoPlan = React.useCallback(async () => {
        setAutoPlan({ phase: 'building' })
        setView('auto')
        try {
          const r = await fetch('/plugins/getnote/auto-plan', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ minGroup: 5 }),
          })
          const d = await r.json()
          setAutoPlan(d && d.ok
            ? { phase: 'ready', data: d }
            : { phase: 'error', error: (d && d.error) || ('HTTP ' + r.status) })
        } catch (e) {
          setAutoPlan({ phase: 'error', error: String((e && e.message) || e) })
        }
      }, [])

      // 自动归类生成完计划后，「执行」只有一个入口：把这份计划交棒给「确认执行」页。
      // 为何不在自动归类页直接干跑：两个页都能写线上时，用户分不清「我刚点的
      // 是哪一个」；而且自动归类页以前压根不渲染干跑结果（点了像没反应）。
      const goApplyFromAuto = React.useCallback(() => {
        const d = (autoPlan && autoPlan.data) || {}
        setPlan({
          data: d.plan || null,
          planPath: d.planPath || '',
          phase: 'ready',
          source: 'auto',
          summary: d.summary || null,
          actions: d.actions || 0,
          exceededHighRisk: !!d.exceededHighRisk,
        })
        setResult(null)
        setArmed(false)
        setView('apply')
      }, [autoPlan])

      // 导航：一级入口压到 4 个。
      //
      // 为何从 7 个改：M3 tabs 明写「5 个以上就挤」、Apple tab bar ≤ 5、
      // Windows Top 导航 ≤ 5，没有任何一家为 7 个背书；而中栏最小只有 400px，
      // 中文长标签肯定溢——溢出菜单在窄布局里恰恰最难找。
      //
      // 合并的依据是数据，不是感觉：「按课程整理」与「归整笔记」展示的是
      // 同一批对象的两个切法（实测两向分组冲突数均为 0），所以收成一页两段；
      // 「批量归类」作用在「未归库的 2147 篇」上，输入不相交，所以独立保留。
      const nav = [
        // ① 默认落地页：使用频次最高的那个，不是「执行日志」这类事后页。
        { id: 'organize', label: T('navOrganize', '整理笔记') },
        { id: 'auto', label: T('navAuto', '批量归类') },
        { id: 'apply', label: T('navApply', '执行 / 回退') },
        { id: 'status', label: T('navStatus', '现状与日志') },
      ]
      const act = { openKb: [openKb, setOpenKb], openCourse: [openCourse, setOpenCourse],
        srch: { set: (patch) => setSrch((x) => ({ ...x, ...patch })), run: runFind },
        pub: { run: runPublish, index: runIndex, state: pub },
        openBook: [openBook, setOpenBook], sel: [sel, setSel], setSel, onPlanMenu,
        showShelf: [showShelf, setShowShelf], showUnknown: [showUnknown, setShowUnknown],
        onAutoPlan, goApplyFromAuto, autoPlan,
        // 讲内笔记 / 复制 ID / AI 带入
        lecOpen, lecNotes, toggleLec, copyText, copiedKey,
        aiPick, aiPickFromTree,
        // 从勾选直达：不用先跳去子区再手动选一次
        delPickFromSel, preview, loadPreview, previewFromSel, previewKey, clearPreview,
        // 按课程整理（得到课程 → 书 → 讲）
        cg, cgQ, setCgQ, cgOpen, setCgOpen, cgBusy, cgResult,
        loadCourseGroups, runCourseArchive, mergeLecture, cgArmed, setCgArmed,
        cgActive, cgClear: clearLectureMerge,
        // 标签视图
        tagView, setTagView, tagStats, loadTagStats,
        // 834 个标签的过滤/排序状态（全部单层，不做检索找不到）
        tagQ, setTagQ, tagMin, setTagMin, tagExpandAll, setTagExpandAll,
        // 新建标签的挂靠笔记（平台无独立建标签接口）
        createAnchor, setCreateAnchor,
        // 标签操作
        tagOpen: [tagOpen, setTagOpen],
        tagManage: { fromTag: [tmFromTag, setTmFromTag], toTag: [tmToTag, setTmToTag],
          busy: [tmBusy, setTmBusy], result: [tmResult, setTmResult] },
        // AI 建议
        aiAdvice, setAiAdvice, aiAdviceBusy, setAiAdviceBusy,
        aiAdviceResult, setAiAdviceResult, aiPrune, setAiPrune,
        undo: undos, onUndo, undoResult, undoBusy, undoArmed, setUndoArmed,
        // 「分类调整」页的目标选择器直接读这几个键。
        // act 是 renderXxx 的唯一入参：新增 render 用到的键必须在这里同步，
        // 漏了就是默认视图一渲染就 throw（被平台错误边界吞成一片空白）。
        targetKind, setTargetKind, topicId, setTopicId, tagName, setTagName,
        newKbName, setNewKbName,
        del: { open: [delOpen, setDelOpen], ids: [delIds, setDelIds],
          ack: [delAck, setDelAck], result: [delResult, setDelResult],
          busy: [delBusy, setDelBusy], armed: [delArmed, setDelArmed],
          skipTrash: [delSkipTrash, setDelSkipTrash],
          run: runDelete, resolveFromSel: loadFromSel, resolving: delResolving },
        mg: { open: [mgOpen, setMgOpen], ack: [mgAck, setMgAck],
          title: [mgTitle, setMgTitle], result: [mgResult, setMgResult],
          busy: [mgBusy, setMgBusy], armed: [mgArmed, setMgArmed],
          ids: [mgIds, setMgIds], run: runMerge, fromSel: mergeFromSel },
        selPaths: Array.from(sel) }

      // 一级入口 → 渲染。四个入口，内部用分段控件切子视图。
      //
      // 旧 id（course / structure / ai / overview / log）不再是一级入口，
      // 但仍保留可直达能力（goView 兼容），免得内部链接和旧状态失效。
      let content
      if (view === 'organize') {
        // 「整理笔记」：同一批对象的两个切法，用分段控件互切。
        content = renderOrganize(T, h, P, sub, act, {
          sub, setSub, aiData, pack, packBusy, packError, sprout, sproutBusy,
          aiNoteId, setAiNoteId, loadPack, checkSprout, go: setView,
          activeAction, setActiveAction, buildPayload, payload, copyPayload,
          inv, sum, pkm, srch,
          // AI 子页还要两个东西：带入结果、以及从树里带入选中的讲。
          pick: act.aiPick, aiPickFromTree: act.aiPickFromTree,
        })
      } else if (view === 'auto') content = renderAuto(T, h, P, autoPlan,
        { onAutoPlan, goApply: goApplyFromAuto, go: setView, inv,
          // 从「批量归类」跳 AI：AI 已降为「整理笔记」的第三段，
          // 所以要先切一级入口、再切分段，单一 setView 做不到。
          goOrganize: (id) => { setSub(id); setView('organize') } })
      else if (view === 'apply') content = renderApply(T, h, P, { ...plan, result },
        { run: runApply, busy, armed, setArmed,
          undo: undos, onUndo, undoResult, undoBusy, undoArmed, setUndoArmed })
      else content = renderStatus(T, h, P,
        { sub: subSt, setSub: setSubSt, sum, pkm, srch, log, reloadLog: loadLog, act })




      return h('div', { style: P.root },
        h('header', { style: P.header },
          h('div', { style: { flex: 1, minWidth: 0 } },
            h('h1', { style: P.title }, T('title', 'Mgetbrain')),
            h('p', { style: P.subtitle },
              T('subtitle', '本地镜像是安全网：所有改动先在这里预演，确认后才写线上。'))),
          h('span', { style: P.pill }, T('localFirst', '本地优先'))),

        h('div', { style: P.scenBar },
          nav.map((x) => h('button', {
            key: 'nav-' + x.id,
            style: view === x.id ? { ...P.scenChip, ...P.scenChipActive } : P.scenChip,
            onClick: () => setView(x.id),
          }, x.label))),

        h('main', { style: P.body }, content))
    }

    /**
     * 分段控件（segmented control）。
     *
     * 为何不用「一排页签」：Apple HIG 明确 segmented control 用于
     * 「closely related choices that affect an object, state, or view」，
     * 例子恰好是 inspector 面板；M3 也限定它用于 2–5 项、语义是
     * 「switch views」。我们要切的正是同一个对象的不同视图，不是互不相关的模块，
     * 所以用分段控件而不是一级页签。
     *
     * 为何不直接用平台的 SegmentedTabs：
     *   它不在 asar 的 node_modules 里（只以 bundle 模块形式存在），
     *   而插件与它的契约只能从使用侧推断。本插件已经有一整套自绘的
     *   样式（S/P 两套），自绘一个 20 行的分段控件比引入未验证依赖更稳。
     *   代价：无障碍属性要自己写（已写 role/aria-selected）。
     */
    function Seg({ items, value, onChange, label }) {
      return h('div', { style: P.segBar, role: 'tablist', 'aria-label': label || '' },
        items.map((it) => {
          const on = it.id === value
          return h('button', {
            key: 'seg-' + it.id,
            type: 'button',
            role: 'tab',
            'aria-selected': on ? 'true' : 'false',
            title: it.title || '',
            style: on ? { ...P.segItem, ...P.segItemOn } : P.segItem,
            onClick: () => onChange && onChange(it.id),
          }, it.label)
        }))
    }

    /** 一个数字卡片。 */
    function Stat({ label, value, hint, tone }) {
      return h('div', { style: { ...P.stat, ...(tone ? P.statTone[tone] : null) } },
        h('div', { style: P.statValue }, value),
        h('div', { style: P.statLabel }, label),
        hint ? h('div', { style: P.statHint }, hint) : null)
    }

    /** 排行条：名字 + 数量 + 占比条。 */
    function RankRow({ name, count, max, suffix }) {
      const pct = max > 0 ? Math.round(count * 100 / max) : 0
      return h('div', { style: P.rankRow },
        h('div', { style: P.rankName, title: name }, name),
        h('div', { style: P.rankBarWrap },
          h('div', { style: { ...P.rankBar, width: Math.max(2, pct) + '%' } })),
        h('div', { style: P.rankCount }, String(count) + (suffix || '')))
    }

    /** 「笔记现状」页：真实数据。 */
    /**
     * 知识管理体检：这个库现在能不能拿给 AI 用。
     *
     * 两件事合在一张卡里，因为它们回答的是同一个问题：
     *   · brief —— AI 读到什么（待办、主要来源、自己记的主题）
     *   · ids   —— 名字与 ID 是否对得上（对不上，AI 就指错东西）
     * 都是只读、纯本地，所以带「刷新」按钮，不加任何确认闸门。
     */
    function renderPkm(T, h, P, pkm) {
      const head = h('div', { style: { ...P.sgHead, marginTop: 16 } },
        h('h2', { style: { ...P.cardTitle, marginBottom: 0 } },
          T('pkmTitle', 'AI 能读到什么')),
        h('span', { style: { ...P.muted, fontSize: 11 } },
          T('pkmSub', '只读体检：不调 API、不耗配额')))

      if (pkm.phase === 'loading') {
        return h('section', { style: { ...P.card, marginTop: 14 } }, head,
          h('p', { style: P.muted }, T('pkmLoading', '正在读本地镜像…')))
      }
      if (pkm.phase === 'error') {
        return h('section', { style: { ...P.card, marginTop: 14 } }, head,
          h('p', { style: { ...P.muted, color: 'var(--dsw-alias-state-error-primary)' } },
            T('pkmFail', '读取失败：') + (pkm.error || '')))
      }
      if (pkm.phase !== 'ready') {
        return h('section', { style: { ...P.card, marginTop: 14 } }, head,
          h('p', { style: P.muted }, T('pkmIdle', '切到本页后会自动读一次。')))
      }

      const b = pkm.brief || {}
      const s = b.scope || {}
      const ids = pkm.ids || {}
      const drift = (ids.id_renamed || []).length
      const dup = (ids.same_name_multi_id || []).length
      const overlap = ids.kb_tag_overlap_count || 0
      const ownTopics = b.own_topics || { tags: [], kbs: [], untagged: 0 }
      const todos = b.todos || []

      return h('section', { style: { ...P.card, marginTop: 14 } }, head,

        h('div', { style: P.statRow },
          h(Stat, { label: T('pkmTotal', '笔记'), value: s.notes_total || 0,
            hint: T('pkmTotalHint', '篇') }),
          h(Stat, { label: T('pkmOwn', '自己记的'), value: s.own || 0,
            hint: Math.round((s.own || 0) * 100 / Math.max(1, s.notes_total || 1)) + '%' }),
          h(Stat, { label: T('pkmTodos', '没合上的待办'), value: b.todos_total || 0,
            tone: (b.todos_total || 0) > 0 ? 'warn' : 'ok',
            hint: T('pkmTodosHint', '条') }),
          h(Stat, { label: T('pkmDup', '名字撞 ID'), value: dup,
            tone: dup > 0 ? 'warn' : 'ok',
            hint: T('pkmDupHint', '组') })),

        // 待办：这是 AI 最能直接帮上忙的东西
        h('div', { style: { marginTop: 12 } },
          h('h3', { style: { ...P.cardTitle, fontSize: 13 } },
            T('pkmTodoHead', '没合上的待办')),
          todos.length
            ? h('div', null, todos.slice(0, 8).map((t, i) =>
                h('div', { key: 'td' + i, style: { ...P.rowLine, flexDirection: 'column', alignItems: 'flex-start', gap: 2 } },
                  h('span', { style: { fontSize: 12 } }, '· ' + String(t.text || '').slice(0, 80)),
                  h('span', { style: { ...P.muted, fontSize: 10.5 } },
                    (t.created || '?') + '  ← ' + String(t.title || '').slice(0, 40)))))
            : h('p', { style: P.muted },
                T('pkmNoTodo', '没有被结构化的待办。注意这不等于事情都做完了——也可能只是没写进笔记。'))),

        // 自己记的主题：标签 + 知识库
        h('div', { style: { marginTop: 12 } },
          h('h3', { style: { ...P.cardTitle, fontSize: 13 } },
            T('pkmOwnHead', '自己的记录归到什么')),
          h('div', { style: P.chipWrap },
            (ownTopics.tags || []).map((t, i) =>
              h('span', { key: 'ot' + i, style: P.chip }, t.name + ' ' + t.count)),
            (ownTopics.kbs || []).map((k, i) =>
              h('span', { key: 'ok' + i, style: { ...P.chip, fontWeight: 600 } },
                k.name + ' ' + k.count))),
          (ownTopics.untagged || 0) > 0
            ? h('p', { style: { ...P.muted, fontSize: 11 } },
                T('pkmUntagged', '还有') + ' ' + ownTopics.untagged + ' '
                + T('pkmUntaggedUnit', '篇自己的记录两边都没归。AI 看不到它们属于什么主题。'))
            : null),

        // ID 一致性
        h('div', { style: { marginTop: 12 } },
          h('h3', { style: { ...P.cardTitle, fontSize: 13 } },
            T('pkmIdsHead', '名字与 ID 是否对得上')),
          dup > 0
            ? h('div', null, (ids.same_name_multi_id || []).slice(0, 5).map((x, i) =>
                h('p', { key: 'dup' + i, style: { ...P.muted, fontSize: 11.5, color: 'var(--dsw-alias-state-warning-primary)' } },
                  '· ' + (x.kind === 'tag' ? T('pkmKindTag', '标签') : T('pkmKindKb', '知识库'))
                  + ' 「' + x.name + '」→ ' + (x.ids || []).join(', ')
                  + '（' + (x.count || 0) + ' ' + T('pkmNotesUnit', '篇') + '）')))
            : h('p', { style: { ...P.muted, fontSize: 11.5 } },
                T('pkmNoDup', '没发现同名不同 ID。'))), 

        h('div', { style: { display: 'flex', gap: 8, marginTop: 12, alignItems: 'center' } },
          h('button', { style: P.btn, onClick: () => pkm.reload && pkm.reload() },
            T('pkmRefresh', '重新体检')),
          overlap > 0
            ? h('span', { style: { ...P.muted, fontSize: 11 } },
                T('pkmOverlap', '知识库名与标签名重复') + ' ' + overlap + ' '
                + T('pkmOverlapHint', '个（结构性冗余，不一定是错）'))
            : null),
        h('p', { style: P.dirLine }, T('pkmHint',
          '这些数字只来自本地镜像。想让 AI 真正读懂某个主题，用 context-pack 取那一条的上下文。')))
    }

    // 本地检索 + 按库发布。
    //
    // 为什么放进「笔记现状」页而不是单开一个标签：检索的对象就是「这批笔记」，
    // 和上面的体检数字看的是同一份东西；单开一个页会让「我在看什么」割裂。
    //
    // 文案原则（用户明确要求过）：每个状态都要回答「我要不要管」。
    // 尤其「还没建索引」不能报成错误 —— 它只是还没准备，要说清下一步点哪儿。
    function renderPkmSearch(T, h, P, srch, pub, act) {
      const st = srch || { phase: 'idle', q: '', kb: '', hits: [], count: 0 }
      const pb = pub || { phase: 'idle', dir: '', msg: '', error: null }
      const list = (st.hits || []).map((x, i) => h('div', { key: 'h' + i, style: P.rowLine },
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('a', {
            href: 'https://www.biji.com/note/' + x.note_id,
            target: '_blank', rel: 'noreferrer',
            style: { color: 'var(--dsw-alias-label-primary)', textDecoration: 'none' },
          }, String(x.title || x.note_id).slice(0, 70)),
          x.snippet ? h('div', { style: P.muted }, String(x.snippet).slice(0, 110)) : null,
          (x.kb || x.created || x.owner)
            ? h('div', { style: P.muted }, [x.created ? String(x.created).slice(0, 10) : '',
              x.owner || '', x.type || '', x.kb ? '[' + x.kb + ']' : '']
              .filter(Boolean).join('  '))
            : null)))

      let noteLine = null
      if (st.phase === 'needIndex') {
        noteLine = h('p', { style: P.warn },
          T('pkmNeedIndex', '还没有本地索引。点下面的「建索引」——全量约 40 秒，只写本地文件，不联网、不耗配额。'))
      } else if (st.phase === 'error') {
        noteLine = h('p', { style: P.warn }, '检索失败：' + String(st.error || ''))
      } else if (st.phase === 'loading') {
        noteLine = h('p', { style: P.muted }, T('pkmSearching', '检索中…'))
      } else if (st.phase === 'ready') {
        noteLine = h('p', { style: st.count ? P.ok : P.muted },
          st.count ? T('pkmHitN', '命中 ') + st.count + T('pkmHitUnit', ' 条') +
            T('pkmHitCap', '（最多显示 20）')
            : T('pkmNoHit', '没有命中。这是字面检索——试试更短的关键词。'))
      }

      let pubLine = null
      if (pb.phase === 'loading') {
        pubLine = h('p', { style: P.muted }, T('pkmPublishing', '正在导出…'))
      } else if (pb.phase === 'error') {
        pubLine = h('p', { style: P.warn }, '发布失败：' + String(pb.error || ''))
      } else if (pb.phase === 'ready') {
        pubLine = h('div', null,
          h('p', { style: P.ok }, pb.msg || T('pkmPubDone', '已导出')),
          h('p', { style: P.dirLine }, pb.dir || ''),
          h('p', { style: P.muted },
            T('pkmPubHow', '打开该目录的 index.html 即可阅读，search.html 是纯前端搜索；整个目录可打包发人，不依赖网络与凭据。')))
      }

      return h('div', { style: { marginTop: 18 } },
        h('div', { style: P.groupLabel }, T('pkmSearchTitle', '本地检索与发布')),
        h('p', { style: P.muted },
          T('pkmSearchIntro', '检索只查本地镜像，不联网、不耗配额；结果是字面匹配，不是语义检索。')),

        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } },
          h('input', {
            style: Object.assign({}, P.input, { flex: '1 1 240px' }),
            placeholder: T('pkmSearchPh', '搜标题或正文，例如：高考 强基'),
            value: st.q || '',
            onChange: (e) => act.srch.set({ q: e.target.value }),
          }),
          // 归属筛选：同一个账号里混着三个人，不分开搜出来的东西没法用。
          // 搜「志愿」不分人，出来的是孩子的事；我只想看我的事时这就是噪声。
          h('select', {
            style: Object.assign({}, P.select, { flex: '0 0 108px' }),
            value: st.owner || '',
            onChange: (e) => act.srch.set({ owner: e.target.value }),
          }, [
            h('option', { key: 'all', value: '' }, T('pkmOwnerAll', '全部人')),
            h('option', { key: 'me', value: '我' }, T('pkmOwnerMe', '我')),
            h('option', { key: 'kid', value: '孩子' }, T('pkmOwnerKid', '孩子')),
            h('option', { key: 'sp', value: '老婆' }, T('pkmOwnerSpouse', '老婆')),
            h('option', { key: 'sh', value: '共用' }, T('pkmOwnerShared', '共用')),
            h('option', { key: 'un', value: '未知' }, T('pkmOwnerUnknown', '未知')),
          ]),
          h('button', {
            style: P.btn,
            onClick: () => act.pub.index(),
          }, T('pkmBuildIndex', '建索引')),
        ),
        noteLine,
        st.note ? h('p', { style: P.muted }, st.note) : null,
        list.length ? h('div', null, list) : null,

        h('div', { style: { marginTop: 22 } },
          h('div', { style: P.groupLabel }, T('pkmPubTitle', '按知识库导出成可发布的站点')),
          h('p', { style: P.muted },
            T('pkmPubIntro', '选一个库，导出一个自包含目录（索引页 + 每篇一页 + 搜索页）。不带凭据、不用联网。')),
          h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } },
            h('input', {
              style: Object.assign({}, P.input, { flex: '1 1 240px' }),
              placeholder: T('pkmPubPh', '知识库名，例如：university'),
              value: st.kb || '',
              onChange: (e) => act.srch.set({ kb: e.target.value }),
            }),
            h('button', {
              style: P.primary,
              onClick: () => act.pub.run(st.kb),
            }, T('pkmPubGo', '导出')),
          ),
          pubLine,
        ),
      )
    }

    // 归属分布：一个账号，三个人。
    //
    // 为什么这块要放在首屏：用户打开插件想知道的是「这个库现在能不能用」。
    // 在不知道「几千篇里九成以上是全家一起读的摘录、只有两百多篇是自己记的」之前，
    // 任何「分类进度 3%」都会被误读成「我落后了」。
    // 这块给出的是一个更准的图景：该管的只有那 269 篇，其中按人分开看。
    function renderOwnerDist(T, h, P, pkm) {
      const pers = pkm && pkm.personas
      if (!pers) {
        // 降级不能是空白：要说清「没拿到」和「为什么」，别让人以为没有归属数据。
        return h('section', { style: { ...P.card, marginTop: 14 } },
          h('h2', { style: P.cardTitle }, T('ownDistTitle', '这个账号里都有谁的内容')),
          h('p', { style: P.muted },
            T('ownDistUnavailable',
              '归属统计没拿到（可能镜像还没下载完）。它只读本地文件，不影响其他功能。')))
      }
      const byAll = pers.by_owner || {}
      const byOwn = pers.by_owner_own || {}
      // 顺序固定：我 / 孩子 / 老婆 / 共用 / 未知。
      // 让人每次都按同一个顺序扫，不用重新找。
      const order = ['我', '孩子', '老婆', '共用', '未知']
      const tone = { '我': null, '孩子': null, '老婆': null, '共用': 'ok', '未知': 'warn' }
      const total = pers.notes_total || 0
      const ownTotal = pers.own_total || 0

      const rows = order.filter((o) => byAll[o]).map((o, i) => {
        const n = byAll[o] || 0
        const own = byOwn[o] || 0
        return h('div', { key: 'o' + i, style: P.rowLine },
          h('span', { style: { flex: '0 0 52px', fontWeight: 600 } }, o),
          h('span', { style: { flex: '1 1 auto' } },
            n + T('ownUnit', ' 篇') +
            (total ? '  ' + Math.round(n * 100 / total) + '%' : '')),
          h('span', { style: { flex: '0 0 auto', ...P.muted } },
            T('ownSelfRecorded', '自己记的 ') + own + T('ownUnit', ' 篇')))
      })

      // 空白笔记单独说一句。不说的话「未知 98 篇」看起来像 98 件事要做，
      // 实际其中 20 篇是空白录音，不用管。
      const blankN = (pers.blank_own && pers.blank_own.count) || 0
      const unknownN = (pers.unknown_own || []).length

      return h('section', { style: { ...P.card, marginTop: 14 } },
        h('h2', { style: P.cardTitle }, T('ownDistTitle', '这个账号里都有谁的内容')),
        h('p', { style: P.muted },
          T('ownDistIntro',
            '这是三个人共用的一个账号：我、孩子、老婆。归属按知识库、标题、正文三种本地信号判定。')),
        h('p', { style: P.muted },
          T('ownDistScope', '全账号 ') + total + T('ownUnit', ' 篇，其中 ') +
          ownTotal + T('ownDistOnly', ' 篇是自己记的——只有这批带工作方向和待办。')),
        rows.length ? h('div', null, rows) : null,
        blankN
          ? h('p', { style: P.muted },
              T('ownDistBlank', '其中空白/测试笔记 ') + blankN + T('ownDistBlank2', ' 篇，不用管。'))
          : null,
        unknownN
          ? h('p', { style: P.warn },
              T('ownDistUnknown', '判不出来的 ') + unknownN +
              T('ownDistUnknown2',
                ' 篇需要你指一下（不自动猜）。在检索里把归属选「未知」就能逐条看。'))
          : h('p', { style: P.ok }, T('ownDistAllDone', '自己记的笔记都已分清归属。')),
        h('p', { style: P.dirLine }, T('ownDistConf', '归属配置：') + (pers.conf_path || '')))
    }

    function renderOverview(sum, T, h, P, pkm, srch, act) {
      if (sum.phase === 'loading') {
        return h('section', { style: P.card }, h('p', { style: P.muted }, T('loading', '正在读取本地镜像…')))
      }
      if (sum.phase === 'error') {
        return h('section', { style: P.card },
          h('h2', { style: P.cardTitle }, T('overviewTitle', '当前笔记现状')),
          h('p', { style: { ...P.muted, color: 'var(--dsw-alias-state-error-primary)' } },
            T('loadFail', '读取失败：') + sum.error))
      }
      const d = sum.data
      if (!d.total) {
        return h('section', { style: P.card },
          h('h2', { style: P.cardTitle }, T('overviewTitle', '当前笔记现状')),
          h('p', { style: P.muted }, T('overviewTitleEmpty', '本地镜像还是空的。先跑一次下载，Markdown 就会出现在这里。')),
          h('p', { style: P.dirLine }, d.dir))
      }

      const pctNoTopic = Math.round(d.noTopic * 100 / d.total)
      const maxCourse = d.courses.length ? d.courses[0].count : 1

      return h('div', null,
        // 数字总览
        h('div', { style: P.statRow },
          h(Stat, { label: T('statTotal', '本地镜像'), value: d.total, hint: T('statTotalHint', '篇 Markdown') }),
          h(Stat, { label: T('statNoTopic', '未归知识库'), value: d.noTopic,
            hint: pctNoTopic + '%', tone: pctNoTopic > 30 ? 'warn' : null }),
          h(Stat, { label: T('statNoTag', '无标签'), value: d.noTag,
            hint: Math.round(d.noTag * 100 / d.total) + '%', tone: 'ok' }),
          h(Stat, { label: T('statCourses', '可拆专题'), value: d.courses.length,
            hint: T('statCoursesHint', '按量排序') })),

        // 最该动手的事
        h('section', { style: { ...P.card, marginTop: 14 } },
          h('h2', { style: P.cardTitle }, T('biggestTitle', '最该先动手的地方')),
          d.courses.slice(0, 8).map((x, i) => h(RankRow, {
            key: 'c' + i, name: x.name, count: x.count, max: maxCourse,
          }))),

        // 类型分布
        h('section', { style: { ...P.card, marginTop: 14 } },
          h('h2', { style: P.cardTitle }, T('typesTitle', '笔记类型分布')),
          h('div', { style: P.chipWrap },
            Object.entries(d.byType).sort((a, b) => b[1] - a[1]).map(([k, v]) =>
              h('span', { key: k, style: P.chip }, k + ' ' + v)))),

        renderOwnerDist(T, h, P, pkm),

        pkm ? renderPkm(T, h, P, pkm) : null,
        renderPkmSearch(T, h, P, srch, act.pub.state, act),
        h('p', { style: P.dirLine }, T('dirLabel', '镜像目录：') + d.dir))
    }

    // ────────────────────────────────────────────────────────────────
    //  「分类调整」页：真实层级浏览 + 可执行动作
    //
    //  为什么做成树而不是列表：官方 API 里 topics 是平的（只有 id/name/scope），
    //  一个人的真实结构是「知识库 → 系列 → 书 → 讲 → 划线」。这棵树不在服务器上，
    //
    //  交互约定：先选中（不写线上），再生成计划，最后显式确认才发写请求。
    //  删除一律走双重闸门（勾选 + 输入词），与 gn.py 的 CLI 保持一致。
    // ────────────────────────────────────────────────────────────────
    /**
     * 「整理笔记」：一级入口 #1，内部分段切三个子视图。
     *
     * 为何把「按课程整理」与「归整笔记」放在同一页：
     *   2026-12-03 实测（镜像 4417 篇）同一课程内「(课程,标题)→链接」与
     *    「链接→标题」两向映射冲突数均为 0 —— 它们是同一棵树的两个切法，
     *    不是一个功能，所以用分段控件而不是两个并列页签。
     *
     * 为何 AI 也收进来：它同样只读、同样作用在当前这批笔记上，
     *   但没有「写线上」能力，所以放第三段，不占一级入口。
     */
    function renderOrganize(T, h, P, subview, act, ctx) {
      // 三段的名字里就把「自动 / 手动」写进去。
      //
      // 为何：用户反馈「按知识库和按标签的操作和意图有些弄不清」，
      // 而他对两个页面的理解（前一个自动、后一个手动勾选再合并）
      // 本来就是对的——是界面没把这个区别说出来。
      // 自动 = 工具知道哪几条属于同一讲；手动 = 工具不知道，得你挑。
      const items = [
        { id: 'course', label: T('segCourse', '自动合并 · 按课程'),
          title: T('segCourseWhy', '工具按「同一讲」自动分组，你点一下就合。不用自己挑。') },
        { id: 'kb', label: T('segKb', '手动合并 · 按知识库'),
          title: T('segKbWhy', '你自己勾选任意几条，再决定合成一篇并放到哪个库。') },
        { id: 'ai', label: T('segAi', 'AI 帮我想'),
          title: T('segAiWhy', '只读：取素材、给提示词，不写线上') },
      ]
      const bar = h(Seg, {
        items, value: subview, label: T('segOrganizeLabel', '整理方式'),
        onChange: (id) => ctx.setSub && ctx.setSub(id),
      })
      // 分段条下面跟一行说明：这是「这一页在干什么」的一句话，
      // 让用户不用点开就知道自动/手动的区别。
      const hint = h('p', { style: { ...P.muted, fontSize: 11.5, margin: '2px 0 10px' } },
        subview === 'kb'
          ? T('segKbHint', '手动：勾选任意笔记（可跨讲）→ 选「移动到」哪个知识库，或在下方合并成一篇。')
          : subview === 'ai'
            ? T('segAiHint', '只读：把选中的笔记打包给 AI 看，不写线上。')
            : T('segCourseHint', '自动：按平台记录的「同一讲」分组，每讲一个合并按钮。旧笔记不删。'))
      let body
      if (subview === 'kb') body = renderStructure(T, h, P, ctx.inv, act)
      else if (subview === 'ai') {
        body = renderAI(T, h, P,
          { data: ctx.aiData, pack: ctx.pack, packBusy: ctx.packBusy,
            packError: ctx.packError, sprout: ctx.sprout, sproutBusy: ctx.sproutBusy,
            pick: ctx.pick },
          { noteId: ctx.aiNoteId, setNoteId: ctx.setAiNoteId, loadPack: ctx.loadPack,
            checkSprout: ctx.checkSprout, go: ctx.go, activeAction: ctx.activeAction,
            setActiveAction: ctx.setActiveAction, buildPayload: ctx.buildPayload,
            payload: ctx.payload, copyPayload: ctx.copyPayload })
      } else body = renderCourse(T, h, P, act)
      return h('div', null, bar, hint, body)
    }

    /**
     * 「现状与日志」：一级入口 #4，内部分段切两个只读子视图。
     * 两者都是「不写线上、偶尔来查」，合并后仍是两段，用户随时能到。
     */
    function renderStatus(T, h, P, ctx) {
      const items = [
        { id: 'now', label: T('segNow', '笔记现状') },
        { id: 'log', label: T('segLog', '执行日志') },
      ]
      const bar = h(Seg, {
        items, value: ctx.sub, label: T('segStatusLabel', '查看哪一项'),
        onChange: (id) => ctx.setSub && ctx.setSub(id),
      })
      const body = ctx.sub === 'log'
        ? renderLog(T, h, P, ctx.log, ctx.reloadLog)
        : renderOverview(ctx.sum, T, h, P, ctx.pkm, ctx.srch, ctx.act)
      return h('div', null, bar, body)
    }

    /**
     * 按课程整理：得到课程 → 书（《》）→ 讲（链接 id）。
     *
     * 为何这一页最重要：用户的绝大部分笔记是得到课程的划线。
     * 平台对每条划线都存了「来源 + 原始链接」，而 dedao 的 article id 一讲一个，
     * 所以「哪几条来自同一讲」是确定的，不用猜、不用去抓网页。
     */
    function renderCourse(T, h, P, act) {
      const st = act.cg || { phase: 'idle' }
      const q = (act.cgQ || '').trim().toLowerCase()
      const open = act.cgOpen || new Set()
      const setOpen = act.setCgOpen || (() => {})
      const data = (st.data || {})
      const courses = data.courses || []

      const head = h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' } },
        h('h2', { style: { ...P.cardTitle, margin: 0 } }, T('cgTitle', '按课程整理')),
        h('span', { style: { ...P.muted, fontSize: 11.5 } },
          T('cgSub', '按「每讲」把同一讲的划线聚成一篇；旧划线移入待清理')),
        h('button', { style: { ...P.btn, marginLeft: 'auto' },
          onClick: () => act.loadCourseGroups && act.loadCourseGroups() },
        T('cgRefresh', '重新扫描')))

      if (st.phase === 'idle' || st.phase === 'loading') {
        return h('div', null, head,
          h('section', { style: P.card },
            h('p', { style: P.muted }, T('cgLoading', '正在本地聚合（不联网，扫 4000+ 个文件头）…'))))
      }
      if (st.phase === 'error') {
        return h('div', null, head,
          h('section', { style: P.card },
            h('p', { style: { ...P.muted, color: 'var(--dsw-alias-state-error-primary)' } },
              T('cgFail', '读取失败：') + String(st.error || ''))))
      }

      const shown = q
        ? courses.filter((c) => (c.course || '').toLowerCase().indexOf(q) >= 0
            || (c.books || []).some((b) => (b.book || '').toLowerCase().indexOf(q) >= 0))
        : courses

      const toggle = (key) => {
        const next = new Set(open)
        if (next.has(key)) next.delete(key); else next.add(key)
        setOpen(next)
      }

      // 每一讲一行，右侧直接给「合并」按钮 —— 用户不需要再把 note_id 抄到别处。
      // 已合并的讲不给按钮（避免重复建），改显「已合并」。
      const renderLecture = (it) => {
        const done = !!it.mergedInto
        // 上限要在这里就拦住，不能等用户点了才报错。
        // 实测单本电子书最多 130 条，而 cmd_merge 的上限是 MAX_MERGE_IDS（200），
        // 两者同一个数字，否则会出现「按钮可点但一跑就抬」的坑。
        const tooBig = (it.ids || []).length > MERGE_MAX
        const canMerge = !done && !tooBig && (it.ids || []).length >= 2
        // 这一讲是不是正在处理 / 刚算完的那个。
        const isActive = act.cgActive === it.url
        const res = act.cgResult && act.cgResult.lectureUrl === it.url ? act.cgResult : null
        const row = h('div', { key: 'lc-' + it.url,
          style: { ...P.treeRow, paddingLeft: 26, cursor: 'default' } },
        h('span', { style: P.treeChev }, done ? '✓' : '·'),
        h('span', { style: { ...P.treeName, opacity: done ? 0.72 : 1 } },
          (it.title || '').slice(0, 60)),
        h('span', { style: P.treeCount }, String(it.notes)),
        done
          ? h('span', { style: { ...P.muted, fontSize: 11, marginLeft: 8 } },
              T('cgMerged', '已合并'))
          : h('button', {
              style: { ...P.btn, marginLeft: 8, padding: '2px 8px', fontSize: 11 },
              disabled: !!act.cgBusy || !canMerge,
              title: canMerge
                ? T('cgMergeWhy', '把这一讲的划线并成一篇（先干跑）')
                : tooBig
                  ? T('cgMergeTooBig', '这一讲有 {n} 条，超过单次 {m} 条上限，需要分批')
                      .replace('{n}', (it.ids || []).length).replace('{m}', MERGE_MAX)
                  : T('cgMergeFew', '这一讲只有 1 条，不需要合并'),
              onClick: () => act.mergeLecture && act.mergeLecture(it),
            }, T('cgMerge', '合并')))

        // ── 就地反馈：在哪儿点，就在哪儿出结果 ──
        //
        // 以前预览写在页面底部，点完按钮后树里什么都不变（用户以为没点上）。
        // 现在：正在算 → 显示「正在算…」；算完 → 就地展开条数与确认按钮。
        const panel = !isActive ? null : h('div', {
          style: { paddingLeft: 40, paddingRight: 4, marginTop: 4, marginBottom: 6 },
        },
          !res
            ? h('p', { style: { ...P.muted, fontSize: 11.5 } },
                T('cgWorking', '正在算这一讲怎么并…'))
            : !res.ok
              ? h('p', { style: { color: 'var(--dsw-alias-state-error-primary)', fontSize: 11.5 } },
                  T('cgGenFail', '失败：') + String(res.error || ''))
              : res.dryRun
                ? h('div', { style: { ...P.cardInset } },
                    h('p', { style: { fontSize: 12, margin: '0 0 4px' } },
                      T('cgPreviewBody', '将把 {n} 条划线并成 1 篇，旧笔记不删。')
                        .replace('{n}', res.count || 0)),
                    h('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } },
                      h('button', {
                        style: { ...P.btn, ...P.primary, padding: '3px 10px', fontSize: 11.5 },
                        disabled: !!act.cgBusy,
                        onClick: () => act.mergeLecture && act.mergeLecture({
                          url: it.url, title: it.title, ids: (it.ids || []),
                        }),
                      }, T('cgConfirmMerge', '确认合并（会得到新 note_id）')),
                      h('button', {
                        style: { ...P.btn, padding: '3px 10px', fontSize: 11.5 },
                        onClick: () => act.cgClear && act.cgClear(),
                      }, T('cgCancel', '取消'))))
                : h('p', { style: { color: 'var(--dsw-alias-state-success-primary)', fontSize: 11.5 } },
                    T('cgMergedOk', '已合并成一篇，新 note_id：{id}')
                      .replace('{id}', res.newNoteId || '?')))

        return panel ? [row, panel] : row
      }

      const renderBook = (b, ckey) => {
        const key = ckey + '\u0000' + b.book
        const isOpen = open.has(key)
        return [
          h('div', { key: 'bk-' + key, style: { ...P.treeRow, paddingLeft: 14, cursor: 'pointer' },
            onClick: () => toggle(key) },
          h('span', { style: P.treeChev }, isOpen ? '▾' : '▸'),
          h('span', { style: P.treeName }, '《' + b.book + '》'),
          h('span', { style: P.treeCount }, b.notes + ' 条 / ' + b.lectures + ' 讲')),
          ...(isOpen ? b.items.map((it) => renderLecture(it)) : []),
        ]
      }

      const nodes = []
      shown.forEach((c) => {
        const ckey = 'c-' + c.course
        const isOpen = open.has(ckey)
        nodes.push(h('div', { key: ckey, style: { ...P.treeRow, cursor: 'pointer' },
          onClick: () => toggle(ckey) },
        h('span', { style: P.treeChev }, isOpen ? '▾' : '▸'),
        h('span', { style: P.treeName }, c.course),
        h('span', { style: P.treeCount }, c.notes + ' 条')))
        if (isOpen) c.books.forEach((b) => { nodes.push(...renderBook(b, ckey)) })
      })

      return h('div', null,
        head,
        h('p', { style: { ...P.muted, fontSize: 11.5 } },
          T('cgStat', '共 {c} 门课程，{n} 条带出处的笔记。点课程展开到书，再展开到讲。')
            .replace('{c}', data.total_courses || 0).replace('{n}', data.total_notes || 0)),
        h('div', { style: { display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' } },
          h('input', {
            style: { ...P.input, width: 240 },
            placeholder: T('cgSearchPh', '搜课程或书名…'),
            value: act.cgQ || '',
            onChange: (e) => act.setCgQ && act.setCgQ(e.target.value),
          }),
          h('span', { style: { ...P.muted, fontSize: 11.5 } },
            T('cgShown', '显示 {a} / {b} 门').replace('{a}', shown.length).replace('{b}', courses.length))),
        h('div', { style: P.treeBox }, nodes.length ? nodes
          : h('p', { style: { ...P.muted, padding: 10 } }, T('cgEmpty', '没有匹配的课程。'))),
        h('section', { style: { ...P.card, marginTop: 12 } },
          h('h2', { style: P.cardTitle }, T('cgActTitle', '生成归档计划')),
          h('p', { style: { ...P.muted, fontSize: 11.5 } },
            T('cgActHint', '把旧划线移入「待清理」并打「已合并」。只生成计划，不会直接改线上。')),
          h('div', { style: { display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' } },
            h('button', { style: { ...P.btn, ...P.primary },
              disabled: !!act.cgBusy || !(act.cgQ || '').trim(),
              title: T('cgGenWhy', '先在上面搜索框输入课程或书名关键词，避免误操作'),
              onClick: () => act.runCourseArchive && act.runCourseArchive({ course: act.cgQ }) },
            act.cgBusy ? T('cgGenBusy', '正在生成…') : T('cgGen', '为当前搜索词生成归档计划')),
            h('span', { style: { ...P.muted, fontSize: 11 } },
              T('cgGenNote', '生成后会跳到「执行 / 回退」页，那里干跑与确认'))),
          act.cgResult && !act.cgResult.ok
            ? h('p', { style: { color: 'var(--dsw-alias-state-error-primary)', fontSize: 11.5 } },
              T('cgGenFail', '失败：') + String(act.cgResult.error || ''))
            : null))
    }

    /**
     * 标签视图：知识库扁平，下面按标签分层（标签名里的 `/` 还原层级）。
     *
     * 为何不做「知识库 → 标签」两层：平台知识库内无目录（实测），
     * 而用户要的是「像 App 里那样的目录」——所以直接把标签作为第一层，
     * 知识库信息放到每个标签组后面的 chip 里（一条笔记可能属于多个库）。
     */
    function renderTagView(T, h, P, ts, act) {
      const head = h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' } },
        h('h2', { style: { ...P.cardTitle, margin: 0 } }, T('tvTitle', '标签整理')),
        h('span', { style: { ...P.muted, fontSize: 11.5 } },
          T('tvSub', '知识库是扁平的（平台无目录），层级用标签名里的 / 表示')),
        h('button', { style: { ...P.btn, marginLeft: 'auto' },
          onClick: () => act.setTagView(false) }, T('tvBack', '← 按知识库')))

      if (ts.phase === 'idle' || ts.phase === 'loading') {
        return h('div', null, head,
          h('section', { style: P.card },
            h('p', { style: P.muted }, T('tvLoading', '正在本地聚合标签（不联网，扫 4000+ 个文件头）…'))))
      }
      if (ts.phase === 'error') {
        return h('div', null, head,
          h('section', { style: P.card },
            h('p', { style: { ...P.muted, color: 'var(--dsw-alias-state-error-primary)' } },
              T('tvFail', '读取失败：') + String(ts.error || ''))))
      }
      const data = ts.data || {}
      const hierarchy = data.hierarchy || []
      const total = (data.tags || []).length
      const sep = data.sep || '/'

      // ── 过滤与排序 ──────────────────────────────────
      // 实测分布：834 个标签 / 0 个有子节点 / 541 个只挂 1 条笔记。
      // 不排序就是 834 行无意义平铺，所以默认「按用量降序 + 只显≥2 条」。
      const q = (act.tagQ || '').trim().toLowerCase()
      const minN = act.tagMin == null ? 2 : act.tagMin
      const matchAll = !!act.tagExpandAll

      const visible = (() => {
        // 有搜索词时：全量搜（不受 minN 限制），否则命中不了只挂 1 条的小标签
        let list = hierarchy
        if (q) list = list.filter((n) => n.name.toLowerCase().indexOf(q) >= 0)
        else if (!matchAll) list = list.filter((n) => (n.count || 0) >= minN)
        // 按用量降序：常用标签在顶上，不用往下翻
        return list.slice().sort((a, b) => (b.count || 0) - (a.count || 0))
      })()

      // 标签行：子节点靠「行内按钮」展开，不靠行点击（行点击已改为填「原标签」）。
      const [open, setOpen] = act.tagOpen || [new Set(), () => {}]
      const toggle = (key) => {
        const next = new Set(open)
        if (next.has(key)) next.delete(key); else next.add(key)
        setOpen(next)
      }
      const renderTagNode = (node, path, depth) => {
        const key = path
        const isOpen = open.has(key)
        const hasKids = (node.children || []).length > 0
        const row = h('div', {
          key: 'tg-' + key,
          style: { ...rowStyleOf(P, depth), cursor: 'pointer' },
          // 点行：直接把这个标签名填进下方「原标签」。
          // 为何不单给一个按钮：标签视图的主要用途就是「对它做点什么」，
          // 点一下就能填比先去卡片里手打一遍省事。
          onClick: () => {
            const tm = act.tagManage || {}
            if (tm.fromTag && tm.fromTag[1]) tm.fromTag[1](path)
          },
          title: T('tvTagHint', '点这行把标签名填进下方「原标签」'),
        },
          // 展开箭头是独立的点击区（stopPropagation），否则会跟「填原标签」抢事件。
          hasKids
            ? h('span', {
                style: { ...P.treeChev, cursor: 'pointer' },
                onClick: (e) => { e.stopPropagation(); toggle(key) },
                title: T('tvToggleKids', '展开/收起子标签'),
              }, isOpen ? '▾' : '▸')
            : h('span', { style: P.treeChev }, '·'),
          h('span', { style: P.treeName }, node.name),
          h('span', { style: P.treeCount }, String(node.count)))
        if (!hasKids || !isOpen) return row
        return [row, ...(node.children || []).map((c) => renderTagNode(c, path + sep + c.name, depth + 1))]
      }
      const tagNodes = [].concat(...visible.map((n) => renderTagNode(n, n.name, 0)))

      // 顶部工具行：搜索 / 最小用量 / 展开全部 / 清空
      const tools = h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' } },
        h('input', {
          style: { ...P.input, width: 220 },
          placeholder: T('tvSearchPh', '搜标签名…（可搜全量 {t} 个）').replace('{t}', total),
          value: act.tagQ || '',
          onChange: (e) => act.setTagQ && act.setTagQ(e.target.value),
        }),
        h('span', { style: { fontSize: 12 } }, T('tvMinLabel', '至少')),
        h('select', {
          style: P.select,
          value: String(minN),
          onChange: (e) => act.setTagMin && act.setTagMin(Number(e.target.value)),
        },
          [1, 2, 3, 5, 10, 20].map((n) =>
            h('option', { key: n, value: String(n), style: P.option },
              T('tvMinUnit', '{n} 条笔记').replace('{n}', n)))),
        h('label', { style: { ...P.boolRow, fontSize: 11.5 } },
          h('input', { type: 'checkbox', checked: matchAll,
            onChange: (e) => act.setTagExpandAll && act.setTagExpandAll(e.target.checked) }),
          h('span', null, T('tvAll', '不过滤，全量显示'))),
        h('span', { style: { ...P.muted, fontSize: 11.5 } },
          T('tvShown', '显示 {a} / {b} 个').replace('{a}', visible.length).replace('{b}', total)))


      return h('div', null,
        head,
        h('p', { style: { ...P.muted, fontSize: 11.5 } },
          T('tvStat', '共 {t} 个标签，{n} 条笔记没有标签。分隔符：{sep}')
            .replace('{t}', total).replace('{n}', data.total_untagged || 0).replace('{sep}', sep)),
        tools,
        h('div', { style: P.treeBox },
          tagNodes.length
            ? tagNodes
            : h('p', { style: { ...P.muted, padding: 10 } },
                q
                  ? T('tvNoHit', '没有名字包含「{q}」的标签。').replace('{q}', q)
                  : T('tvNoTag', '当前筛选下没有标签，把「至少」调小或勾上全量显示。'))),
        h('section', { style: { ...P.card, marginTop: 12 } },
          h('h2', { style: P.cardTitle }, T('tvManageTitle', '标签操作')),
          h('p', { style: { ...P.muted, fontSize: 11.5 } },
            T('tvManageHint', '先在上方展开标签，或直接输入标签名。所有写操作都会先出计划、干跑确认后才执行。')),
          renderTagManage(T, h, P, data, act),
          renderAiAdvice(T, h, P, act)))
    }

    /**
     * 标签操作区：新建 / 删除 / 改名 / 批量贴。
     *
     * 重要约束（实测）：
     * - 平台不支持标签改名 ⇒ 用「加新 + 删旧」模拟；
     * - tags/delete 只收单个 tag_id；
     * - 没有「按标签找笔记」读接口 ⇒ 笔记列表来自本地镜像聚合。
     *
     * 所以这里只负责「生成计划」，执行统一去「执行·回退」页（干跑/确认/撤销）。
     */
    function renderTagManage(T, h, P, data, act) {
      const tm = act.tagManage || {}
      const [fromTag, setFromTag] = tm.fromTag || ['', () => {}]
      const [toTag, setToTag] = tm.toTag || ['', () => {}]
      const [busy, setBusy] = tm.busy || [false, () => {}]
      const [result, setResult] = tm.result || [null, () => {}]
      const noteCount = (data.tags || []).reduce((s, t) => s + (t.count || 0), 0)

      // 生成计划：优先用面板输入，其次用当前勾选
      // 一个动作函数，三种调用（改名/合并、只加、只删）。
      // 全部走 tag-plan → apply 的干跑/确认/撤销，不在面板里直写。
      const run = async (payload) => {
        setBusy(true); setResult(null)
        try {
          const r = await fetch('/plugins/getnote/tag-plan', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(payload),
          })
          const d = await r.json()
          setResult(d)
          if (d && d.ok && d.planPath) act.goApply && act.goApply()
        } catch (e) {
          setResult({ ok: false, error: String((e && e.message) || e) })
        } finally { setBusy(false) }
      }
      const selIds = Array.from(act.sel[0] || [])
      // 三种动作共用一条通路：tag-plan 只出计划，执行仍走「执行·回退」。
      // 注意：--from-tag 与 --note-ids 不要同时传，gn.py 会把两批 id 拼在一起产生重复动作。
      const scope = () => (fromTag ? { fromTag } : { noteIds: selIds })
      const doRename = () => run({ ...scope(), toTag })
      const doAdd = () => run({ ...scope(), add: toTag })
      const doDelete = () => run({ ...scope(), remove: fromTag })

      // 新建标签：平台没有「只建标签」的接口，必须挂到一条笔记上。
      // 这里**不猜笔记**：用户必须自己填挂靠笔记 id，否则按钮置灰。
      // 猜的话就会给别人的笔记凭空加一个标签，用户完全不知情。
      //
      // 实现选择（重要）：优先走**已有**的 tag-plan 路由，而不是 /tag-create。
      // 为何：新增路由必须重启 App 才生效（实测 405），而 tag-plan 早就在跑。
      // 两者唯一差别是 tag-create 会幂等跳过已存在的名字 —— 那一步在前端做即可：
      // 已存在的标签没必要再发一次写请求（浪费配额，且会在笔记上重复贴）。
      const doCreate = async () => {
        const anchor = (act.createAnchor || '').trim()
        // 过滤逻辑抽到 splitNewTags（组件外纯函数），以便单独写测试。
        const { needed: fresh, skipped } = splitNewTags(toTag, tagNames)
        if (!anchor || !fresh.length + skipped.length) return
        if (!fresh.length) {
          setResult({ ok: false, skipped,
            error: '这些标签已存在，无需新建：' + skipped.join('、') })
          return
        }

        setBusy(true); setResult(null)
        try {
          const r = await fetch('/plugins/getnote/tag-plan', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ noteIds: [anchor], add: fresh.join(',') }),
          })
          const d = await r.json()
          // 把「跳过了哪些」也告诉用户，别让人以为全都建了
          setResult(d && d.ok ? { ...d, skipped } : d)
          if (d && d.ok && d.planPath) act.goApply && act.goApply()
        } catch (e) {
          setResult({ ok: false, error: String((e && e.message) || e) })
        } finally { setBusy(false) }
      }

      const tagNames = (data.tags || []).map((t) => t.name)
      const canRename = !!fromTag && !!toTag && fromTag !== toTag
      const canAdd = !!toTag && (!!fromTag || selIds.length > 0)
      const canDelete = !!fromTag
      // 新建 = 有新标签名 + 有挂靠笔记，两样都齐才能点
      const canCreate = !!toTag && !!(act.createAnchor || '').trim()

      return h('div', null,
        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' } },
          h('span', { style: { fontSize: 12 } }, T('tmFrom', '原标签')),
          h('input', { style: { ...P.input, width: 180 }, list: 'tm-tags',
            placeholder: T('tmFromPh', '如 强基计划'), value: fromTag,
            onChange: (e) => setFromTag(e.target.value.trim()) }),
          h('datalist', { id: 'tm-tags' },
            tagNames.map((n) => h('option', { key: n, value: n }))),
          h('span', { style: { fontSize: 12 } }, T('tmTo', '新标签')),
          h('input', { style: { ...P.input, width: 180 }, list: 'tm-tags',
            placeholder: T('tmToPh', '如 学业/强基计划（可用 / 分层）'), value: toTag,
            onChange: (e) => setToTag(e.target.value.trim()) }),
          h('button', { style: { ...P.btn, ...P.primary }, disabled: busy || !canRename,
            onClick: doRename, title: T('tmRenameWhy', '需要同时填原标签和新标签，且两者不同') },
          T('tmRename', '改名/合并')),
          h('button', { style: { ...P.btn }, disabled: busy || !canAdd,
            onClick: doAdd, title: T('tmAddWhy', '只填新标签，再加原标签或勾选范围') },
          T('tmAddNow', '只加标签')),
          h('button', { style: { ...P.btn }, disabled: busy || !canDelete,
            onClick: doDelete, title: T('tmDelWhy', '填原标签，删掉它（system 类型删不掉）') },
          T('tmDeleteAsk', '只删标签')),
          h('button', { style: { ...P.btn }, disabled: busy || !canCreate,
            onClick: doCreate,
            title: T('tmCreateWhy', '新建 = 新标签名 + 挂靠笔记 id（平台只能给笔记打标来建标签）') },
          T('tmCreate', '新建标签')),
          busy ? h('span', { style: { ...P.muted, fontSize: 11.5 } }, T('tmBuilding', '正在生成计划…')) : null),

        // 新建标签专用行：平台没有「只建标签」接口，必须指定一条笔记作为措靠。
        // 为何明写而不是自动选：自动选会给别人的笔记凭空加标签，用户不知情。
        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' } },
          h('span', { style: { fontSize: 12 } }, T('tmAnchor', '挂靠笔记')),
          h('input', {
            style: { ...P.input, width: 230 },
            placeholder: T('tmAnchorPh', '填一条笔记 id（建议用自己的草稿）'),
            value: act.createAnchor || '',
            onChange: (e) => act.setCreateAnchor && act.setCreateAnchor(e.target.value.trim()),
          }),
          h('span', { style: { ...P.muted, fontSize: 11 } }, T('tmAnchorHint', '只需填一次；新建的标签会出现在这条笔记上，可事后删掉'))),
        h('p', { style: { ...P.muted, fontSize: 11, marginTop: 6 } },
          T('tmHint', '只填「新标签」= 给选中/原标签的笔记批量加标签；两个都填 = 改名（加新+删旧）。共 {n} 条笔记带标签。')
            .replace('{n}', noteCount)),
        result
          ? h('div', { style: { marginTop: 10 } },
              h('p', { style: { ...P.muted, color: result.ok ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-error-primary)' } },
                result.ok ? T('tmOk', '计划已生成：') + result.planPath : T('tmFail', '失败：') + String(result.error || '')),
              // 新建时提示「哪些已存在被跳过」，否则用户以为全都建了。
              result.ok && result.skipped && result.skipped.length
                ? h('p', { style: { ...P.muted, fontSize: 11, marginTop: 2 } },
                    T('tmCreateSkipped', '已存在、已跳过：{list}')
                      .replace('{list}', result.skipped.join('、')))
                : null,
              result.ok
                ? h('button', { style: { ...P.btn, marginTop: 6 },
                    onClick: () => act.goApply && act.goApply() }, T('tmGoApply', '去「执行·回退」干跑 →'))
                : null)
          : null)
    }

    /**
     * AI 建议区：面板出结构化指令 → 用户粘给 AI → AI 回清单 → 粘回生成计划。
     *
     * 为何不是「面板里跑 AI」：插件是 Cordis 浏览器半，没有 LLM 通道；
     * 而 DSH 的 agent 能调插件工具（getnote_*）。所以正确形态是
     * 「面板出意图，对话里的 AI 出决策，插件出写操作」。
     */
    function renderAiAdvice(T, h, P, act) {
      const sel = act.sel[0] || new Set()
      const txt = act.aiAdvice || ''
      const busy = !!act.aiAdviceBusy
      const res = act.aiAdviceResult
      const cnt = sel.size

      const genPrompt = async () => {
        // 先把勾选解析成 note_ids（面板拿的是层级键）
        act.setAiAdviceBusy && act.setAiAdviceBusy(true)
        act.setAiAdviceResult && act.setAiAdviceResult(null)
        try {
          const ids = []
          if (sel.size) {
            const r = await fetch('/plugins/getnote/resolve', {
              method: 'POST', headers: { 'content-type': 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify({ paths: Array.from(sel) }),
            })
            const d = await r.json()
            if (d && d.noteIds) ids.push(...d.noteIds)
          }
          const statR = await fetch('/plugins/getnote/tag-stats', { credentials: 'same-origin' })
          const stat = await statR.json()
          const topTags = ((stat && stat.tags) || []).slice(0, 25).map((t) => t.name)
          const body = ids.length
            ? ids.map((id) => `  ${id}`).join('\n')
            : '  （未勾选：我会告诉你怎么选）'
          const prompt = [
            '【整理任务】',
            `范围：${cnt} 个层级，解析出 ${ids.length} 条笔记。`,
            `候选标签（按用量）：${topTags.join('、') || '（无）'}`,
            '标签分层用 / 表示，例如 项目/net-shell、领域/AI/Agent。',
            '',
            '请给出每条笔记应归入哪个标签（可多个）；并指出哪些是重复该合并、哪些该删。',
            '输出格式（二选一，不要额外解释）：',
            'A) JSON：[{"note_id":"...","tags":["项目/net-shell"]}, ...]',
            'B) 行式：note_id 标签1,标签2',
            '',
            '笔记 id：',
            body,
          ].join('\n')
          act.setAiAdvice && act.setAiAdvice(prompt)
        } catch (e) {
          act.setAiAdviceResult && act.setAiAdviceResult(
            { ok: false, error: String((e && e.message) || e) })
        } finally {
          act.setAiAdviceBusy && act.setAiAdviceBusy(false)
        }
      }

      const buildPlan = async () => {
        if (!txt.trim()) {
          act.setAiAdviceResult && act.setAiAdviceResult(
            { ok: false, error: '先把 AI 回的清单粘进来' })
          return
        }
        act.setAiAdviceBusy && act.setAiAdviceBusy(true)
        act.setAiAdviceResult && act.setAiAdviceResult(null)
        try {
          const r = await fetch('/plugins/getnote/tag-suggest-plan', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ text: txt, prune: !!act.aiPrune }),
          })
          const d = await r.json()
          act.setAiAdviceResult && act.setAiAdviceResult(d)
          if (d && d.ok) act.goApply && act.goApply()
        } catch (e) {
          act.setAiAdviceResult && act.setAiAdviceResult(
            { ok: false, error: String((e && e.message) || e) })
        } finally {
          act.setAiAdviceBusy && act.setAiAdviceBusy(false)
        }
      }

      return h('section', { style: { ...P.card, marginTop: 12 } },
        h('h2', { style: P.cardTitle }, T('aiAdvTitle', '让 AI 整理这些')),
        h('p', { style: { ...P.muted, fontSize: 11.5 } },
          T('aiAdvHint', '面板出意图、对话里的 AI 出决策、插件出写操作。先勾选笔记，再生成指令拿给 AI；AI 回的清单粘回来就能生成计划。')),
        h('div', { style: { display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' } },
          (() => {
            const genLabel = busy
              ? T('aiAdvBuilding', '正在解析…')
              : T('aiAdvGen', '生成指令（针对勾选的 ') + cnt + T('aiAdvGenSuffix', ' 项）')
            return h('button', { style: { ...P.btn, ...P.primary },
              disabled: busy, onClick: genPrompt }, genLabel)
          })(),
          h('label', { style: { ...P.boolRow, fontSize: 11.5 } },
            h('input', { type: 'checkbox', checked: !!act.aiPrune,
              onChange: (e) => act.setAiPrune && act.setAiPrune(e.target.checked) }),
            h('span', null, T('aiAdvPrune', '顺带清掉不在新清单里的旧标签')))),
        h('textarea', {
          style: { ...P.input, width: '100%', minHeight: 150, marginTop: 8,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11.5 },
          value: txt,
          placeholder: T('aiAdvPh', '点上面「生成指令」得到给 AI 的文本；再把 AI 回的清单粘回这里'),
          onChange: (e) => act.setAiAdvice && act.setAiAdvice(e.target.value),
        }),
        h('div', { style: { display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' } },
          h('button', { style: P.btn,
            onClick: () => { act.copyText && act.copyText(txt, T('aiAdvCopyFail', '已选中，请按 Ctrl+C')) },
            disabled: !txt }, T('aiAdvCopy', '复制给 AI')),
          h('button', { style: { ...P.btn, ...P.primary },
            disabled: busy || !txt.trim(), onClick: buildPlan },
            busy ? T('aiAdvBuilding2', '正在生成计划…') : T('aiAdvBuild', '用这段清单生成计划')),
          res && !res.ok
            ? h('span', { style: { color: 'var(--dsw-alias-state-error-primary)', fontSize: 11.5 } },
                T('aiAdvFail', '失败：') + String(res.error || ''))
            : null,
          res && res.ok
            ? h('span', { style: { color: 'var(--dsw-alias-state-success-primary)', fontSize: 11.5 } },
                T('aiAdvOk', '计划已生成（{n} 个动作，覆盖 {m} 条笔记）')
                  .replace('{n}', res.actions).replace('{m}', res.notes)
                  + (res.unparsedLines ? '；' + res.unparsedLines + ' 行没解析' : ''))
            : null),
        res && res.ok
          ? h('button', { style: { ...P.btn, marginTop: 8 },
              onClick: () => act.goApply && act.goApply() }, T('aiAdvGoApply', '去「执行·回退」干跑 →'))
          : null)
    }

    function rowStyleOf(P, depth) {
      return { ...P.treeRow, paddingLeft: 8 + depth * 14 }
    }

    function renderStructure(T, h, P, inv, act) {
      const [openKb, setOpenKb] = act.openKb
      const [openCourse, setOpenCourse] = act.openCourse
      const [openBook, setOpenBook] = act.openBook
      const sel = act.sel[0]
      // 讲内笔记展开（懒加载）：默认全收起，不看不动。
      const lecOpen = act.lecOpen || new Set()
      const lecNotes = act.lecNotes || {}
      const toggleLec = act.toggleLec || (() => {})
      const copyText = act.copyText || (async () => {})
      const copiedKey = act.copiedKey || ''
      // ── 标签视图：知识库扁平 + 标签分层 ──────────────────
      // 为何与「按知识库」分开：平台知识库是扁平的（实测无目录字段），
      // 而用户要的是「像 App 里那样的目录」——那只能靠标签名带 `/` 自己造。
      const tagView = !!act.tagView
      const tStats = act.tagStats || { phase: 'idle' }
      if (tagView) {
        return renderTagView(T, h, P, tStats, act)
      }
      if (inv.phase === 'loading') {
        return h('section', { style: P.card }, h('p', { style: P.muted }, T('invLoading', '正在本地重建层级（不联网，扫 4000+ 个文件头，约 1–3 秒）…')))
      }
      if (inv.phase === 'error') {
        return h('section', { style: P.card },
          h('h2', { style: P.cardTitle }, T('invTitle', '层级清单')),
          h('p', { style: { ...P.muted, color: 'var(--dsw-alias-state-error-primary)' } },
            T('invFail', '读取失败：') + inv.error),
          h('p', { style: P.muted }, T('invFailHint', '多半是本地镜像还没下载。先在会话里说「用 getnote_download 全量下载」。')))
      }
      const d = inv.data || {}
      const kbs = d.knowledge_bases || []
      if (!kbs.length) {
        return h('section', { style: P.card },
          h('h2', { style: P.cardTitle }, T('invTitle', '层级清单')),
          h('p', { style: P.muted }, T('invEmpty', '本地镜像还是空的，没有可分类的内容。')),
          h('p', { style: P.dirLine }, d.dir || ''))
      }

      // 顶层节点分三类，语义完全不同，不能平铺在一超展示：
      //   kb         = 我自己建的知识库（真分类，我会去用）
      //   book_shelf = 得到电子书自动生成的书架（一本书一个，是“买过什么”不是“我怎么归类”）
      //   untopiced  = 还没归位的笔记（这是待处理入口，不是知识库）
      // 之前三者混在一起，顶层 123 个节点看起来像“我有 123 个知识库”，
      // 实际上真知识库只有 11 个，剩下 111 个全是买书自带的架子。
      const ownKb = kbs.filter((x) => x.kind === 'kb')
      const shelves = kbs.filter((x) => x.kind === 'book_shelf')
      const untopicedNode = kbs.find((x) => x.kind === 'untopiced')
      const unknownKb = kbs.filter((x) => x.kind === 'unknown')
      const [showShelf, setShowShelf] = act.showShelf
      const [showUnknown, setShowUnknown] = act.showUnknown

      const toggle = (setter, cur, key) => () => {
        const next = new Set(cur)
        if (next.has(key)) next.delete(key); else next.add(key)
        setter(next)
      }
      // 勾选/取消一个层级（任意层）。setSel 直接传值，不走 setter。
      // 勾选只负责「选中」（用于合并/移动）；预览走行点击，两者独立。
      // 收集一个层级下的所有「讲」键（级联勾选用）。
      // key 可能是：kb / kb\0co / kb\0co\0book / kb\0co\0book\0lecture。
      const leafKeysUnder = (key) => {
        const parts = String(key).split('\u0000')
        const out = []
        const kbs = (inv && inv.data && inv.data.knowledge_bases) || []
        for (const kb of kbs) {
          if (parts[0] && kb.name !== parts[0]) continue
          for (const co of (kb.courses || [])) {
            if (parts[1] && co.name !== parts[1]) continue
            for (const bk of (co.books || [])) {
              if (parts[2] && (bk.name || '\u0001flat') !== parts[2]) continue
              for (const lc of (bk.lectures || [])) {
                out.push(kb.name + '\u0000' + co.name + '\u0000' + (bk.name || '\u0001flat') + '\u0000' + lc.name)
              }
            }
          }
        }
        return out
      }

      // 勾选只负责「选中」（用于合并/移动）；预览走行点击，两者独立。
      // 级联：选上层（库/系列/书）时，默认把它下面的「讲」全部选中；
      // 取消上层时，一并取消它下面的讲。
      const pick = (key) => {
        const next = new Set(sel)
        const turningOn = !next.has(key)
        if (turningOn) next.add(key); else next.delete(key)
        const leaves = leafKeysUnder(key)
        // 只有上层（含子层）才需要展开；「讲」本身 leaves = [自己]，不影响。
        for (const lk of leaves) {
          if (turningOn) next.add(lk); else next.delete(lk)
        }
        act.setSel(next)
      }
      const chev = (on) => on ? '▾' : '▸'

      const rowStyle = (depth, active) => ({
        ...P.treeRow,
        paddingLeft: 8 + depth * 14,
        background: active ? 'var(--dsw-alias-interactive-bg-hover)' : 'transparent',
      })

      // 把一组知识库节点渲染成树（三类主体逻辑一样，只是颜色/前缀不同）
      const renderKbGroup = (list, opts = {}) => list.map((kb) => {
        const kbOpen = openKb.has(kb.name)
        // 每一层都要能选：勾「知识库」= 整个库一次性归到别处。
        // 之前只有最底的「讲」能勾，4321 条笔记等于要勾几百次——这不是「整理笔记」，
        // 是体力活。cmd_resolve 本来就支持前缀匹配（len(parts) <= 4），
        // 缺的只是界面上的勾框。
        const kbPath = kb.name
        const kbPicked = sel.has(kbPath)
        // 拖拽放置目标：只有「真自建库」能作为目标。
        const kbHdr = h('div', {
          key: 'kb-' + (opts.tag || '') + kb.name,
          style: rowStyle(0, kbPicked),
        },
          h('span', {
            style: P.treeCheck,
            title: T('selHintKb', '选中整个知识库'),
            onClick: (e) => { e.stopPropagation(); pick(kbPath) },
          }, kbPicked ? '☑' : '☐'),
          h('span', {
            style: { ...P.treeChev, cursor: 'pointer' },
            onClick: toggle(setOpenKb, openKb, kb.name),
          }, chev(kbOpen)),
          h('span', {
            style: { ...P.treeName, cursor: 'pointer' }, title: kb.name,
            onClick: toggle(setOpenKb, openKb, kb.name),
          }, kb.name),
          opts.badge
            ? h('span', { style: { ...P.chip, marginLeft: 6, fontSize: 10 } }, opts.badge)
            : null,
          h('span', { style: P.treeCount }, String(kb.count)))

        if (!kbOpen) return kbHdr

        const courseNodes = (kb.courses || []).slice(0, 40).map((co) => {
          const ck = kb.name + '\u0000' + co.name
          const coOpen = openCourse.has(ck)
          const coPicked = sel.has(ck)
          // 不再提供拖拽：实测「选中后拖动」在树里不可靠（嵌套层 + 勾选框抢事件），
          // 改为在下方勾选栏里显式选目标库（见 selBar 的「移动」）。
          const coHdr = h('div', {
            key: 'co-' + ck,
            style: { ...rowStyle(1, coPicked), cursor: 'pointer' },
            onClick: () => act.previewKey(ck),
            title: T('rowPrevHint', '点击预览这个系列的第一条笔记；勾左侧框=选中'),
          },
            h('span', {
              style: P.treeCheck,
              title: T('selHintCourse', '选中整个系列'),
              onClick: (e) => { e.stopPropagation(); pick(ck) },
            }, coPicked ? '☑' : '☐'),
            h('span', {
              style: { ...P.treeChev, cursor: 'pointer' },
              onClick: (e) => { e.stopPropagation(); toggle(setOpenCourse, openCourse, ck)(e) },
            }, chev(coOpen)),
            h('span', {
              style: { ...P.treeName, cursor: 'pointer' }, title: co.name,
              onClick: (e) => { e.stopPropagation(); toggle(setOpenCourse, openCourse, ck)(e) },
            }, co.name),
            h('span', { style: P.treeCount }, String(co.count)))

          if (!coOpen) return coHdr

          const bookNodes = (co.books || []).map((bk) => {
            const bKey = ck + '\u0000' + (bk.name || '\u0001flat')
            const bkOpen = openBook.has(bKey)
            // 空书名 = 服务端已展平（没有书名的单篇）。不再画一层「书」行，
            // 直接把这些讲接在目录下面，否则多一层拿掉正是为了去掉的空壳。
            const isFlat = !bk.name
            const bkPicked2 = sel.has(bKey)
            const bkHdr = h('div', {
              key: 'bk-' + bKey,
              style: { ...rowStyle(2, bkPicked2), cursor: 'pointer' },
              onClick: () => act.previewKey(bKey),
              title: T('rowPrevHint', '点击预览这本书的第一条笔记；勾左侧框=选中'),
            },
              h('span', {
                style: P.treeCheck,
                title: T('selHintBook', '选中整本书'),
                onClick: (e) => { e.stopPropagation(); pick(bKey) },
              }, bkPicked2 ? '☑' : '☐'),
              h('span', {
                style: { ...P.treeChev, cursor: 'pointer' },
                onClick: (e) => { e.stopPropagation(); toggle(setOpenBook, openBook, bKey)(e) },
              }, chev(bkOpen)),
              h('span', {
                style: { ...P.treeName, cursor: 'pointer' }, title: bk.name,
                onClick: (e) => { e.stopPropagation(); toggle(setOpenBook, openBook, bKey)(e) },
              }, bk.name),
              h('span', { style: P.treeCount }, bk.count + T('unitLectures', ' 条')))

            // 「讲」这一层：一本书拆成多讲，每讲的划线分散成多条笔记。
            // 每讲单独一行（带勾框），这是最小粒度，也是唯一能精确选到单篇的粒度。
            // 一个「讲」下的笔记列表。懒加载：只有展开了才发请求。
            const renderLecNotes = (lk, lc, query) => {
              const ln = lecNotes[lk] || { phase: 'idle', notes: [] }
              let body = null
              if (ln.phase === 'loading') {
                body = h('p', { style: { ...P.muted, paddingLeft: 40 } },
                  T('lecNotesLoading', '正在读这一讲的笔记…'))
              } else if (ln.phase === 'error') {
                body = h('p', { style: {
                  ...P.muted, paddingLeft: 40,
                  color: 'var(--dsw-alias-state-error-primary)',
                } }, T('lecNotesFail', '读取失败：') + String(ln.error || ''))
              } else if (!ln.notes.length) {
                body = h('p', { style: { ...P.muted, paddingLeft: 40 } },
                  T('lecNotesEmpty', '这一讲下没有笔记。'))
              } else {
                body = h('div', null, ln.notes.map((n, i) => {
                  const ck = 'cp-' + lk + '-' + i
                  return h('div', {
                    key: ck,
                    style: { display: 'flex', alignItems: 'center', gap: 8,
                      paddingLeft: 40, paddingTop: 2, paddingBottom: 2, fontSize: 11.5 },
                  },
                    h('span', { style: P.treeIcon, title: T('iconNoteLine', '一条笔记') }, '📝'),
                    h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden',
                      textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                      (n.title || '(无标题)').slice(0, 60)),
                    h('span', { style: { ...P.muted, fontVariantNumeric: 'tabular-nums' } },
                      String(n.note_id)),
                    h('button', {
                      style: { ...P.btn, padding: '2px 8px', fontSize: 11 },
                      onClick: () => copyText(String(n.note_id), ck),
                    }, copiedKey === ck ? T('copiedId', '已复制') : T('copyId', '复制 ID')),
                    h('button', {
                      style: { ...P.btn, padding: '2px 8px', fontSize: 11 },
                      onClick: () => act.loadPreview(String(n.note_id)),
                    }, T('pvBtn', '预览')))
                }))
              }
              return h('div', { key: 'ln-' + lk,
                style: { borderBottom: '1px solid var(--dsw-alias-border-l2)' } }, body)
            }

            const lectureRows = (bk.lectures || []).map((lc) => {
              const lk = bKey + '\u0000' + lc.name
              const picked = sel.has(lk)
              const isOpen = lecOpen.has(lk)
              // 传给 lecture-notes 的查询：扁形书（无书名）用空书名
              const query = { kb: kb.name, course: co.name,
                book: isFlat ? '' : (bk.name || ''), lecture: lc.name }
              // 不再拖拽：改为在下方勾选栏里显式选目标库（「移动」）。
              const row = h('div', {
                key: 'lc-' + lk,
                style: { ...rowStyle(isFlat ? 2 : 3, picked), cursor: 'pointer' },
                onClick: () => act.previewKey(lk),
                title: lc.name,
              },
                h('span', { style: P.treeCheck, onClick: (e) => { e.stopPropagation(); pick(lk) } },
                  picked ? '☑' : '☐'),
                h('span', { style: P.treeIcon, title: T('iconNote', '一篇笔记（含多条划线）') }, '📄'),
                h('span', { style: { ...P.treeName, cursor: 'pointer' },
                  onClick: (e) => { e.stopPropagation(); act.previewKey(lk) } },
                  lc.name || '(无标题)'),

                h('span', {
                  style: { ...P.treeCount, cursor: 'pointer',
                    color: 'var(--dsw-alias-label-secondary)' },
                  title: T('lecToggleHint', '展开这一讲下的每条笔记，可复制 note_id'),
                  onClick: (e) => { e.stopPropagation(); toggleLec(lk, query) },
                }, String(lc.count) + T('unitNotes', ' 条') + (isOpen ? ' ▴' : ' ▾')))
              if (!isOpen) return row
              return [row, renderLecNotes(lk, lc, query)]
            })

            // 展平：不画书行，讲直接接在目录下
            if (isFlat) return lectureRows
            if (!bkOpen) return bkHdr
            return [bkHdr, ...lectureRows]
          })
          return [coHdr, ...bookNodes]
        })
        return [kbHdr, ...courseNodes]
      })

      const sectionLabel = (text, hint) => h('div', { style: P.groupLabel },
        h('span', null, text),
        hint ? h('span', { style: P.groupHint }, hint) : null)

      const kbNodes = [].concat(
        sectionLabel(T('secOwnKb', '我的知识库'),
          T('secOwnKbHint', '{n} 个').replace('{n}', ownKb.length)),
        ownKb.length
          ? renderKbGroup(ownKb)
          : [h('p', { key: 'noown', style: { ...P.muted, paddingLeft: 26 } },
              T('secOwnKbEmpty', '还没有自建知识库。'))],

        untopicedNode
          ? [sectionLabel(T('secUntopiced', '待归类'),
              T('secUntopicedHint', '{n} 条没归库').replace('{n}', untopicedNode.count)),
            h('div', {
              key: 'untoped-entry',
              style: { ...rowStyle(0, sel.has('#untopiced')), cursor: 'pointer' },
              onClick: () => {
                const next = new Set(sel)
                if (next.has('#untopiced')) next.delete('#untopiced')
                else next.add('#untopiced')
                act.setSel(next)
              },
            },
              h('span', { style: P.treeCheck }, sel.has('#untopiced') ? '☑' : '☐'),
              h('span', { style: P.treeName }, T('untopicedName', '未归知识库')),
              h('span', { style: P.treeCount }, String(untopicedNode.count)))]
          : [],

        [sectionLabel(T('secShelf', '电子书书架'),
          T('secShelfHint', '{n} 个 · 得到自动生成').replace('{n}', shelves.length)),
          h('div', {
            key: 'shelf-toggle',
            style: { ...rowStyle(0, false), cursor: 'pointer' },
            onClick: () => setShowShelf(!showShelf),
          },
            h('span', { style: P.treeChev }, chev(showShelf)),
            h('span', { style: P.treeName },
              showShelf
                ? T('shelfHide', '收起书架（买过的书）')
                : T('shelfShow', '展开书架（买过的书，共 {n} 个）').replace('{n}', shelves.length)))],
        showShelf ? renderKbGroup(shelves, { tag: 'shelf', badge: T('badgeShelf', '书') }) : [],

        unknownKb.length
          ? [sectionLabel(T('secUnknown', '未区分'),
              T('secUnknownHint', '未拉取 scope 缓存，分不出是库还是书架')),
            h('p', { key: 'unkhint', style: { ...P.muted, paddingLeft: 26 } },
              T('secUnknownAction', '跑一次 gn.py kb-scopes（或点上面的刷新）就能分清楚。'))]
          : [],
        showUnknown && unknownKb.length ? renderKbGroup(unknownKb, { tag: 'unk' }) : []
      )

      const totalSel = sel.size
      // 单栏（master-detail），不再左右分栏。
      //
      // 为何改：这一页原来占一整页时，30%（树） + 70%（预览）是合理的；
      // 但它现在是「整理笔记」里的第二段，中栏最窄只有 400px，于是用户看到
      // 「上半截全宽、下半截只占左边一小块」的割裂感（本次反馈就是这么来的）。
      // SIDEBAR-DESIGN §2.2 的规则也是：400px 宽里不做并排两栏。
      //
      // 现在：默认整宽显示树；点某一行进入预览（整宽）；预览顶部有「← 返回」。
      const previewing = !!(act.preview && act.preview.phase && act.preview.phase !== 'idle')
      if (previewing) {
        return h('div', null,
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' } },
            h('button', { style: P.btn, onClick: () => act.clearPreview && act.clearPreview() },
              T('pvBack', '← 返回列表'))),
          renderPreview(T, h, P, act.preview, act))
      }
      return h('div', null,
        // 说明全宽（在两栏之上）
        h('p', { style: { ...P.muted, marginBottom: 10 } },
          T('invIntro', '层级分三类，语义不同：我的知识库（我自己建的）、待归类（还没归库的笔记）、电子书书架（得到买书自动生成，不是我的分类）。\n官方 API 里知识库是平的，目录/书/讲 只存在于本地重建。')),
        h('p', { style: { ...P.muted, fontSize: 11.5 } },
          T('invDirOnly', '结构口径：知识库（平台·扁平）→ 系列（本地按第一个内容标签分组，唯一）→ 书（本地从标题提取）→ 讲（本地按文章聚合）。')),
        // 视图切换：平台知识库扁平无目录，标签视图能自己造层级
        h('div', { style: { display: 'flex', gap: 8, marginBottom: 10 } },
          h('button', { style: { ...P.btn, ...(act.tagView ? {} : P.primary) },
            onClick: () => act.setTagView(false) }, T('viewKb', '按知识库')),
          h('button', { style: { ...P.btn, ...(act.tagView ? P.primary : {}) },
            onClick: () => act.setTagView(true) }, T('viewTag', '按标签'))),
        // 整宽：树在上，勾选栏与各操作区在下（不再左右分栏）
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          h('div', { style: P.treeBox }, kbNodes),
          h('p', { style: P.dirLine },
            T('invStat', '共 {t} 条笔记，未归知识库 {u} 条，无来源 {s} 条。')
              .replace('{t}', d.total).replace('{u}', d.untopiced).replace('{s}', d.no_source)),
          totalSel
              ? h('div', { style: P.selBar },
              h('span', null, T('selCount', '已选 {n} 项').replace('{n}', totalSel)),
              h('button', { style: P.btn, onClick: () => act.setSel(new Set()) },
                T('selClear', '清空')),
              // 勾选完直接给动作，不必先跳去下面的小区再重新选一次。
              // 按钮本身不做 resolve（那要异步），点击后才由子区去解析；
              // 不可用时把原因写在 title 里，不静默变灰。
              h('button', {
                style: P.btn,
                title: T('selMergeHint', '把勾选解析成笔记，带进下面的合并区'),
                onClick: () => act.mg.fromSel && act.mg.fromSel(),
              }, T('selMerge', '合并')),
              h('button', {
                style: P.btn,
                title: T('selDelHint', '只处理一条；多条时请只勾一个「讲」'),
                onClick: () => act.delPickFromSel(),
              }, T('selDelete', '删除')),
              h('button', {
                style: P.btn,
                title: T('selPrevHint', '读本地镜像正文，不联网'),
                onClick: () => act.previewFromSel(),
              }, T('selPreview', '预览')),

              // 移动目标选择器：勾选后可一次性移到某个知识库（也可只加标签）。
              h('span', { style: { marginLeft: 'auto', fontSize: 11.5 } }, T('targetLabel', '移动到：')),
              h('select', {
                style: P.select,
                value: act.targetKind,
                onChange: (e) => act.setTargetKind(e.target.value),
              },
                h('option', { value: 'kb', style: P.option }, T('targetKbOpt', '知识库')),
                h('option', { value: 'tag', style: P.option }, T('targetTagOpt', '标签'))),
              act.targetKind === 'kb'
                // 之前这里是必填 topic_id 输入框，用户根本不知道 ID 从哪来。
                // 库存清单（inventory）里本来就有每个库的真实 id，直接拿来用；
                // 没清单时退化为「新建/按名归库」，总之不需要人去翻 ID。
                ? h('select', {
                    style: P.select,
                    value: act.topicId,
                    onChange: (e) => act.setTopicId(e.target.value),
                  },
                    h('option', { value: '', style: P.option }, T('kbPickPh', '选择目标知识库…')),
                    ownKb.map((k) => h('option', { key: k.id || k.name, value: k.id || ('name:' + k.name), style: P.option },
                      `${k.name}（${k.count}）`)),
                    h('option', { value: '__new__', style: P.option },
                      T('kbPickNew', '＋ 新建知识库（手填名字）')))
                : h('input', {
                    style: { ...P.input, width: 130 },
                    placeholder: T('tagPh', '新标签名'),
                    value: act.tagName,
                    onChange: (e) => act.setTagName(e.target.value),
                  }),
              // 选了「新建」才让人手填库名（这是唯一需要打字的地方）
              act.targetKind === 'kb' && act.topicId === '__new__'
                ? h('input', {
                    style: { ...P.input, width: 130 },
                    placeholder: T('kbNewNamePh', '新库名'),
                    value: act.newKbName || '',
                    onChange: (e) => act.setNewKbName(e.target.value),
                  })
                : null,
              h('button', { style: { ...P.btn, ...P.primary }, onClick: act.onPlanMenu },
                T('selMove', '移动 / 生成计划 →')))
          : h('p', { style: P.muted },
              T('selHint', '勾选笔记（可多选）后，在下方选「移动到」哪个知识库，再生成计划。')),
            renderMerge(T, h, P, act),
            renderDelete(T, h, P, act),
            // 预览不再常驻：点行进入（见函数开头的 previewing 分支），
            // 这里只留「AI 建议」，避免同一页出现两块预览。
            // AI 建议：面板出意图 → 对话里的 AI 出决策 → 生成计划
            renderAiAdvice(T, h, P, act))
      )
    }

    /**
     * 笔记正文预览（读本地镜像，不联网、不耗配额）。
     *
     * 为何不直接调 note/detail：① 会耗读配额；② 本地镜像本来就是安全网，
     * 预览就该走本地，这样即使断网/凭据失效也能看。
     */
    /**
     * 极简 Markdown 渲染：只处理笔记里真实出现的东西——
     * 标题、列表、引用、粗体/斜体、行内代码、链接、图片、分隔线。
     *
     * 为何不引第三方库：插件是 Cordis bundle，不装 npm 包（装了就得多一个依赖要跟着升级）；
     * 而笔记正文 95% 是上面这几种语法，够用。不支持的语法就按原文显示，不报错。
     */
    function renderMarkdown(src, h, P) {
      const lines = String(src || '').split('\n')
      const out = []
      let i = 0
      let key = 0
      const kid = () => 'md' + (key++)

      // 行内：**粗体**、*斜体*、`代码`、[文字](url)
      const inline = (text) => {
        const nodes = []
        let rest = String(text)
        let guard = 0
        while (rest.length && guard++ < 200) {
          const m = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/.exec(rest)
          if (!m) { nodes.push(rest); break }
          if (m.index > 0) nodes.push(rest.slice(0, m.index))
          const tok = m[0]
          if (tok.startsWith('**')) {
            nodes.push(h('strong', { key: kid() }, tok.slice(2, -2)))
          } else if (tok.startsWith('`')) {
            nodes.push(h('code', { key: kid(), style: { background: 'var(--dsw-alias-bg-layer-3)', padding: '0 3px', borderRadius: 3 } }, tok.slice(1, -1)))
          } else if (tok.startsWith('[')) {
            const lm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok)
            nodes.push(h('a', { key: kid(), href: lm[2], target: '_blank', rel: 'noreferrer' }, lm[1]))
          } else {
            nodes.push(h('em', { key: kid() }, tok.slice(1, -1)))
          }
          rest = rest.slice(m.index + tok.length)
        }
        return nodes
      }

      while (i < lines.length) {
        const ln = lines[i]
        const t = ln.trim()
        if (!t) { i++; continue }
        // 代码块
        if (t.startsWith('```')) {
          const buf = []
          i++
          while (i < lines.length && !lines[i].trim().startsWith('```')) { buf.push(lines[i]); i++ }
          i++
          out.push(h('pre', { key: kid(), style: P.logPre }, buf.join('\n')))
          continue
        }
        // 标题
        const hm = /^(#{1,6})\s+(.*)$/.exec(t)
        if (hm) {
          const lv = hm[1].length
          out.push(h('h' + lv, { key: kid(), style: { margin: '10px 0 4px', fontSize: 15 - (lv - 1) } }, ...inline(hm[2])))
          i++; continue
        }
        // 分隔线
        if (/^(-{3,}|\*{3,})$/.test(t)) { out.push(h('hr', { key: kid(), style: { border: 'none', borderTop: '1px solid var(--dsw-alias-border-l2)', margin: '8px 0' } })); i++; continue }
        // 图片（单独一行）
        const im = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(t)
        if (im) {
          out.push(h('img', { key: kid(), src: im[2], alt: im[1], style: { maxWidth: '100%', borderRadius: 6, margin: '6px 0' } }))
          i++; continue
        }
        // 无序列表（连续行合并）
        if (/^[-*]\s+/.test(t)) {
          const items = []
          while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
            items.push(h('li', { key: kid() }, inline(lines[i].trim().replace(/^[-*]\s+/, ''))))
            i++
          }
          out.push(h('ul', { key: kid(), style: { margin: '4px 0', paddingLeft: 20 } }, ...items))
          continue
        }
        // 有序列表
        if (/^\d+[.、]\s+/.test(t)) {
          const items = []
          while (i < lines.length && /^\d+[.、]\s+/.test(lines[i].trim())) {
            items.push(h('li', { key: kid() }, inline(lines[i].trim().replace(/^\d+[.、]\s+/, ''))))
            i++
          }
          out.push(h('ol', { key: kid(), style: { margin: '4px 0', paddingLeft: 20 } }, ...items))
          continue
        }
        // 引用
        if (t.startsWith('>')) {
          const buf = []
          while (i < lines.length && lines[i].trim().startsWith('>')) {
            buf.push(lines[i].trim().replace(/^>\s?/, '')); i++
          }
          out.push(h('blockquote', { key: kid(), style: { borderLeft: '3px solid var(--dsw-alias-border-l2)', paddingLeft: 10, margin: '6px 0', color: 'var(--dsw-alias-label-secondary)' } }, ...inline(buf.join(' '))))
          continue
        }
        // 普通段落（合并相邻非空行）
        const para = [ln]
        i++
        while (i < lines.length && lines[i].trim()
          && !/^(#{1,6}\s|[-*]\s|\d+[.、]\s|>|```|!\[)/.test(lines[i].trim())) {
          para.push(lines[i]); i++
        }
        out.push(h('p', { key: kid(), style: { margin: '6px 0', lineHeight: 1.7 } }, ...inline(para.join('\n'))))
      }
      return out
    }

    function renderPreview(T, h, P, pv, act) {
      const p = pv || { phase: 'idle', notes: [], error: '' }
      if (p.phase === 'idle') {
        // 右栏占位：说清「点行就是预览」，不空白。
        return h('section', { style: { ...P.card, marginTop: 12 } },
          h('h2', { style: P.cardTitle }, T('pvTitle', '笔记预览（本地镜像）')),
          h('p', { style: P.muted }, T('pvHint', '点左侧任意一行（系列 / 书 / 讲）就在这里看它的第一条笔记。勾选是另一回事：勾左侧框=选中，用于合并与移动。')))
      }
      const list = p.notes || []
      let body = null
      if (p.phase === 'loading' && !list.length) {
        body = h('p', { style: P.muted }, T('pvLoading', '正在读本地镜像…'))
      } else if (p.phase === 'error' && !list.length) {
        body = h('p', { style: { ...P.muted, color: 'var(--dsw-alias-state-error-primary)' } },
          T('pvFail', '读取失败：') + String(p.error || ''))
      } else if (list.length) {
        // 勾几个就预览几个：一条笔记一张卡片，按勾选顺序排。
        body = list.map((n, idx) => h('article', {
          key: 'pv-' + String(n.note_id || idx),
          style: { borderBottom: '1px solid var(--dsw-alias-border-l2)', paddingBottom: 10, marginBottom: 14 },
        },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            h('span', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } },
              String(idx + 1) + '/' + list.length),
            h('span', { style: { fontWeight: 600, fontSize: 13 } }, String(n.title || '(无标题)')),
            n.type ? h('span', { style: P.chip }, String(n.type)) : null,
            n.topics && n.topics.length
              ? h('span', { style: P.chip }, String(n.topics.join(' / '))) : null,
            h('a', {
              href: 'https://www.biji.com/note/' + encodeURIComponent(String(n.note_id)),
              target: '_blank', rel: 'noreferrer',
              style: { color: 'var(--dsw-alias-label-primary)', fontSize: 11 },
            }, T('pvOpen', '打开原文'))),
          n.tags && n.tags.length
            ? h('div', { style: { ...P.chipWrap, marginTop: 6 } },
                n.tags.map((t, i) => h('span', { key: 'pt' + i, style: P.chip }, String(t))))
            : null,
          h('div', { style: { marginTop: 8 } },
            renderMarkdown(String(n.body || '').slice(0, 12000), h, P))))
      } else {
        body = h('p', { style: P.muted }, T('pvEmpty', '没有可预览的笔记。'))
      }
      // 条数过多时给个交代，不默默截断。
      const over = p.error && list.length ? h('p', { style: { ...P.muted, fontSize: 11 } }, String(p.error)) : null
      const clearBtn = list.length
        ? h('button', { style: { ...P.btn, marginLeft: 'auto' },
            onClick: () => act.clearPreview && act.clearPreview() }, T('pvClear', '清掉预览'))
        : null
      return h('section', { style: { ...P.card, marginTop: 12 } },
        h('div', { style: { display: 'flex', alignItems: 'center' } },
          h('h2', { style: { ...P.cardTitle, margin: 0 } },
            T('pvTitle', '笔记预览（本地镜像）')
              + (list.length ? ' · ' + list.length + ' 条' : '')),
          clearBtn),
        over,
        body)
    }

    /**
     * 删除区（默认收起）。
     *
     * 为何单独一个区、还要主动展开：删除是单程票。官方 FAQ 自列
     * 「删除后直接彻底删除、未进回收站」，所以这里不做“一键批量删”。
     * 流程故意长：展开 → 填/选中一条 → 勾「我知道可能不可恢复」→ 干跑 → 真删。
     * 干跑会先把正文存到 <数据目录>/trash/，真删时也先存再删
     * （gn.py 里存不下就拒绝删，不给“反正有回收站”的幻觉）。
     */
    function renderDelete(T, h, P, act) {
      const dl = act.del || {}
      const [open, setOpen] = dl.open || [false, () => {}]
      const [ids, setIds] = dl.ids || [[], () => {}]
      const [ack, setAck] = dl.ack || [false, () => {}]
      const [result, setResult] = dl.result || [null, () => {}]
      const [busy, setBusy] = dl.busy || [false, () => {}]
      const [armed, setArmed] = dl.armed || [false, () => {}]
      const delResolving = !!dl.resolving

      // 删除直接从勾选带入，不需要手填 ID（一般人也找不到）。
      // 多条也能删：列表列出来，逐条执行，失败原因逐条显示。
      const picked = (act.selPaths || []).slice()
      const canUse = picked.length > 0
      const head = h('div', { style: { ...P.sgHead, marginTop: 16 } },
        h('h2', { style: { ...P.cardTitle, marginBottom: 0 } }, T('delTitle', '删除笔记')),
        h('span', { style: { ...P.muted, fontSize: 11 } },
          T('delSub', '单程票：平台删除可能不进回收站，本工具会先存本地副本')),
        h('button', {
          style: { ...P.btn, marginLeft: 'auto' },
          onClick: () => setOpen(!open),
        }, open ? T('delCollapse', '收起') : T('delExpand', '展开删除区')))

      if (!open) {
        return h('section', { style: { ...P.card, marginTop: 12 } }, head)
      }

      return h('section', { style: { ...P.card, marginTop: 12 } }, head,
        h('p', { style: P.muted }, T('delWarn',
          '官方 FAQ 自列 bug：删除后可能直接彻底删除、不进回收站。所以删前会先把正文存到本地 trash/；存不下时默认拒绝（可勾选下方「不备份」强制删）。')),

        // 待删列表（从勾选带入）
        ids.length
          ? h('div', { style: { marginTop: 10 } },
              h('p', { style: { fontSize: 12, marginBottom: 4 } },
                T('delIdsTitle', '将删除 {n} 条：').replace('{n}', ids.length)),
              h('ul', { style: { margin: 0, paddingLeft: 18, maxHeight: 120, overflow: 'auto' } },
                ids.map((id, i) => h('li', { key: 'del-' + i, style: { fontSize: 11.5, fontVariantNumeric: 'tabular-nums' } }, String(id)))),
              h('button', { style: { ...P.btn, marginTop: 6, fontSize: 11 },
                onClick: () => { setIds([]); setArmed(false) } }, T('delClearIds', '清空列表')))
          : h('p', { style: { ...P.muted, fontSize: 11.5, marginTop: 10 } },

        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' } },
          canUse
            ? h('button', {
                style: P.btn,
                disabled: delResolving,
                onClick: () => dl.resolveFromSel && dl.resolveFromSel(picked),
              }, delResolving
                ? T('delResolving', '正在解析…')
                : T('delUseSel', '用勾选的笔记'))
            : null),

        h('label', { style: { ...P.boolRow, marginTop: 10 } },
          h('input', {
            type: 'checkbox', checked: ack,
            onChange: (e) => { setAck(e.target.checked); setArmed(false) },
          }),
          h('span', { style: { color: 'var(--dsw-alias-state-error-primary)' } },
            T('delAck', '我知道删除可能不可恢复'))),

        // 本地没有副本时（note_not_found）的明确出路
        h('label', { style: { ...P.boolRow, marginTop: 6 } },
          h('input', {
            type: 'checkbox', checked: skipTrash,
            onChange: (e) => setSkipTrash(e.target.checked),
          }),
          h('span', { style: { fontSize: 11.5 } },
            T('delSkipTrash', '不备份直接删（本地镜像里没有这条笔记时选它）'))),

        h('div', { style: { display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' } },
          h('button', {
            style: { ...P.btn, ...(busy || !ids.length || !ack ? { opacity: 0.5, cursor: 'not-allowed' } : null) },
            disabled: busy || !ids.length || !ack,
            onClick: () => dl.run && dl.run(true),
          }, T('delDry', '干跑（先备份到 trash/，不删）')),
          armed
            ? h('button', {
                style: { ...P.btn, ...P.danger, ...(busy ? { opacity: 0.5 } : null) },
                disabled: busy,
                onClick: () => dl.run && dl.run(false),
              }, T('delReally', '真的删掉（不可恢复）'))
            : h('button', {
                style: { ...P.btn, ...(busy || !ids.length || !ack ? { opacity: 0.5, cursor: 'not-allowed' } : null) },
                disabled: busy || !ids.length || !ack,
                onClick: () => setArmed(true),
              }, T('delArm', '准备删除…'))),

        result
          ? h('div', { style: { marginTop: 12 } },
              h('p', { style: { ...P.muted, color: result.ok ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-error-primary)' } },
                result.ok
                  ? T('delOk', '完成。') + (result.dryRun ? T('delOkDry', '（干跑，线上未动）') : '')
                  : T('delFail', '失败：') + (result.error || '')),
              result.trashPath
                ? h('p', { style: P.muted }, T('delTrashAt', '本地副本：') + result.trashPath)
                : null,
              result.output
                ? h('pre', { style: P.logPre }, String(result.output).slice(0, 2000))
                : null)
          : null))
    }

    /**
     * 合并笔记：把多条拼成一条新笔记。
     * 与删除的关键区别：这里**不删任何东西**。风险点不是“不可恢复”，
     * 而是“会得到全新 note_id，指向旧 id 的引用全部断开”。
     * 所以确认文案写的是“我知道会得到新 ID”，而不是“不可恢复”。
     */
    function renderMerge(T, h, P, act) {
      const mg = act.mg || {}
      const [open, setOpen] = mg.open || [false, () => {}]
      const [ack, setAck] = mg.ack || [false, () => {}]
      const [title, setTitle] = mg.title || ['', () => {}]
      const [result, setResult] = mg.result || [null, () => {}]
      const [busy, setBusy] = mg.busy || [false, () => {}]
      const [armed, setArmed] = mg.armed || [false, () => {}]
      const [ids, setIds] = mg.ids || [[], () => {}]
      const list = ids || []
      const picked = (act.selPaths || []).slice()
      const canUse = picked.length > 0

      const head = h('div', { style: { ...P.sgHead, marginTop: 16 } },
        h('h2', { style: { ...P.cardTitle, marginBottom: 0 } }, T('mgTitle', '合并笔记')),
        h('span', { style: { ...P.muted, fontSize: 11 } },
          T('mgSub', '拼成一条新笔记；旧的全部保留，不删')),
        h('button', {
          style: { ...P.btn, marginLeft: 'auto' },
          onClick: () => setOpen(!open),
        }, open ? T('mgCollapse', '收起') : T('mgExpand', '展开合并区')))

      if (!open) return h('section', { style: { ...P.card, marginTop: 12 } }, head)

      return h('section', { style: { ...P.card, marginTop: 12 } }, head,
        h('p', { style: P.muted }, T('mgWarn',
          '平台没有「合并」接口，只能读旧正文 → 写一条新笔记。因此：① 新笔记是全新 ID，指向旧 ID 的链接会断；② 旧笔记一条不删，删旧请另走上面的删除区。')),

        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' } },
          canUse
            ? h('button', {
                style: P.btn,
                onClick: () => mg.fromSel && mg.fromSel(picked),
              }, T('mgUseSel', '用当前勾选作合并源'))
            : h('span', { style: { ...P.muted, fontSize: 11 } },
                T('mgSelNeed', '先在上面的树上勾选要合并的笔记（至少 2 条），或手动填 ID')),
          list.length
            ? h('span', { style: { ...P.muted, fontSize: 12 } },
                T('mgPicked', '已选') + ' ' + list.length + ' ' + T('mgPickedUnit', '条'))
            : null,
          h('button', {
            style: { ...P.btn },
            onClick: () => { setIds([]); setArmed(false); setResult(null) },
          }, T('mgClear', '清空'))),

        // 手动填 ID：合并可以多条，所以给一个逗号分隔的输入框（删除只一条，不同）
        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' } },
          h('span', { style: { fontSize: 12 } }, T('mgIdsLabel', '笔记 ID')),
          h('input', {
            style: { ...P.input, flex: 1, minWidth: 260 },
            placeholder: T('mgIdsPh', '多个 ID 用逗号或空格分隔（至少 2 个）'),
            value: list.join(', '),
            onChange: (e) => {
              const parts = String(e.target.value).split(/[\s,，]+/).map((s) => s.trim())
                .filter((s) => /^\d{10,25}$/.test(s))
              setIds(parts)
              setArmed(false)
            },
          })),

        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' } },
          h('span', { style: { fontSize: 12 } }, T('mgNewTitle', '新笔记标题')),
          h('input', {
            style: { ...P.input, flex: 1, minWidth: 260 },
            placeholder: T('mgNewTitlePh', '留空则自动起名：合并 N 篇 · 第一篇标题'),
            value: title,
            onChange: (e) => setTitle(e.target.value),
          })),

        h('label', { style: { ...P.boolRow, marginTop: 10 } },
          h('input', {
            type: 'checkbox', checked: ack,
            onChange: (e) => { setAck(e.target.checked); setArmed(false) },
          }),
          h('span', { style: { color: 'var(--dsw-alias-state-error-primary)' } },
            T('mgAck', '我知道合并会得到一个全新的笔记 ID，旧 ID 的引用会断'))),

        h('div', { style: { display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' } },
          h('button', {
            style: { ...P.btn, ...(busy || list.length < 2 || !ack ? { opacity: 0.5, cursor: 'not-allowed' } : null) },
            disabled: busy || list.length < 2 || !ack,
            onClick: () => mg.run && mg.run(true, list),
          }, T('mgDry', '干跑（只看预览，不写）')),
          armed
            ? h('button', {
                style: { ...P.btn, ...(busy ? { opacity: 0.5 } : null) },
                disabled: busy,
                onClick: () => mg.run && mg.run(false, list),
              }, T('mgReally', '真的合并（建新笔记）'))
            : h('button', {
                style: { ...P.btn, ...(busy || list.length < 2 || !ack ? { opacity: 0.5, cursor: 'not-allowed' } : null) },
                disabled: busy || list.length < 2 || !ack,
                onClick: () => setArmed(true),
              }, T('mgArm', '准备合并…'))),

        result
          ? h('div', { style: { marginTop: 12 } },
              h('p', { style: { ...P.muted, color: result.ok ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-error-primary)' } },
                result.ok
                  ? T('mgOk', '完成。') + (result.dryRun ? T('mgOkDry', '（干跑，线上未动）') : '')
                  : T('mgFail', '失败：') + (result.error || '')),
              result.newNoteId
                ? h('p', { style: P.muted }, T('mgNewId', '新笔记 ID：') + result.newNoteId)
                : null,
              result.output
                ? h('pre', { style: P.logPre }, String(result.output).slice(0, 3000))
                : null)
          : null)
    }

    /** 「确认执行」页：唯一的写入口。清单 → 干跑 → 真写 → 撤销。 */
    function renderApply(T, h, P, plan, apply) {
      if (plan.phase === 'building') {
        return h('section', { style: P.card },
          h('h2', { style: P.cardTitle }, T('applyTitle', '确认与执行')),
          h('p', { style: P.muted }, T('applyBuilding', '正在把选中的层级解析成具体笔记，并生成计划（不联网）…')))
      }
      if (plan.phase === 'error') {
        return h('section', { style: P.card },
          h('h2', { style: P.cardTitle }, T('applyTitle', '确认与执行')),
          h('p', { style: { ...P.muted, color: 'var(--dsw-alias-state-error-primary)' } },
            T('applyFail', '生成计划失败：') + plan.error))
      }

      const out = plan.result
      const p = plan.data
      const actions = (p && p.actions) || []

      // 三步说明：用户反复问的「先干跑后面确认再点」到底是什么顺序，写死在页首。
      const steps = h('section', { style: { ...P.card, marginBottom: 12 } },
        h('h2', { style: P.cardTitle }, T('applyTitle', '确认与执行')),
        h('p', { style: { ...P.muted, marginBottom: 4 } }, T('applyStepTitle', '三步走完才写线上')),
        h('p', { style: { ...P.muted, fontSize: 11.5, margin: '2px 0' } },
          T('applyStep1', '① 看清单：下面每一行都是一个真实动作。')),
        h('p', { style: { ...P.muted, fontSize: 11.5, margin: '2px 0' } },
          T('applyStep2', '② 先干跑：一个请求都不发，只把「会改哪些」打出来。')),
        h('p', { style: { ...P.muted, fontSize: 11.5, margin: '2px 0' } },
          T('applyStep3', '③ 再真写：按钮要连点两次，写完立刻能撤销。')),
        plan.source
          ? h('p', { style: { ...P.muted, fontSize: 11, marginTop: 6 } },
              plan.source === 'auto'
                ? T('applySourceAuto', '自动归类')
                : T('applySourceManual', '手工选择'))
          : null)

      // 执行区：先干跑，再真写；真写要连点两次。没有计划路径就不给点。
      const bar = h('div', { style: P.selBar },
        h('span', null, T('applyGuard', '先干跑预览，确认后才发写请求。')),
        h('button', {
          style: { ...P.btn, ...P.primary },
          disabled: apply.busy || !plan.planPath,
          onClick: () => apply.run(true, plan.planPath),
        }, apply.busy ? T('applyRunning', '执行中…') : T('applyDryRun', '先干跑（不发写请求）')),
        h('button', {
          style: { ...P.btn, ...(apply.armed ? P.danger : null) },
          disabled: apply.busy || !plan.planPath,
          onClick: () => (apply.armed ? apply.run(false, plan.planPath) : apply.setArmed(true)),
        }, apply.armed
          ? T('applyRealNow', '确认写入线上（不可撤销）')
          : T('applyRealArm', '我要真写 → 需再点一次')))

      // 干跑/真写的结果：单独一张卡，紧贴在按钮下方。
      // 以前是扔在页面最底下的 <pre>，用户反映「刚跑完找不到」。
      const resultCard = out ? h('section', { style: { ...P.card, marginBottom: 12 } },
        h('h2', { style: P.cardTitle },
          out.dryRun ? T('applyDryCardTitle', '干跑结果（线上未动）')
            : out.ok ? T('applyRealCardTitle', '已写入线上')
            : T('applyFailCardTitle', '失败')),
        out.dryRun
          ? h('p', { style: { ...P.muted, fontSize: 11.5 } },
              T('applyDryCardHint', '确认清单和这里的结果一致，再点上面的「真写」。'))
          : null,
        out.ok && !out.dryRun
          ? h('p', { style: { ...P.muted, fontSize: 11.5 } },
              T('applyRealCardHint', '这次改动已拍快照，可在下面「撤销」里回退。'))
          : null,
        out.undoPath ? h('p', { style: P.dirLine }, String(out.undoPath)) : null,
        h('pre', { style: P.logPre },
          String(out.error && !out.ok
            ? (T('applyErr', '失败：') + out.error + '\n' + (out.output || ''))
            : (out.output || '')).slice(0, 8000)))
        : null

      if (!p) {
        // 没有动作清单时（自动归类且计划过大，或还没生成计划）：摘要 + 空态 + 撤销。
        // 无清单也不能不显示撤销：用户可能是刚写完（计划已被活用）才回到这一页。
        const sum = plan.summary || {}
        return h('div', null, steps,
          h('section', { style: P.card },
            plan.actions
              ? h('p', { style: P.muted },
                  T('applyAutoSummaryHint', '这份计划的动作较多，界面只显示摘要；点「干跑」会打印逐批清单。'))
              : h('p', { style: P.muted }, T('applyEmpty',
                  '还没有待执行的计划。去「分类调整」勾选要动的笔记，或去「自动归类」一次归完。')),
            plan.actions
              ? h('div', { style: { ...P.statRow, marginTop: 10 } },
                  h(Stat, { label: T('autoStatGroups', '拟建知识库'), value: sum.groups || 0,
                    hint: T('autoStatGroupsHint', '成规模的组') }),
                  h(Stat, { label: T('autoStatMove', '将归位'), value: sum.notes_to_move || 0,
                    hint: T('autoStatMoveHint', '条笔记') }),
                  h(Stat, { label: T('autoStatKeep', '不动'), value: sum.notes_untouched || 0,
                    hint: T('autoStatKeepHint', '零碎目录，保留原样') }),
                  h(Stat, { label: T('autoStatActions', '动作数'), value: plan.actions || 0,
                    hint: T('autoStatActionsHint', '干跑后再真写') }))
              : null,
            h('p', { style: { ...P.muted, fontSize: 11.5, marginTop: 8 } },
              T('applyEmptyUndoHint', '若刚才已经写过，可直接在下面回退。')),
            plan.planPath
              ? h('p', { style: P.dirLine }, T('planFile', '计划文件：') + plan.planPath)
              : null),
          bar,
          resultCard,
          apply.undo ? renderUndo(T, h, P, apply.undo, apply) : null)
      }

      // 计划可能很长（一整个目录就是一条 kb_batch_add，但标签是逐条），
      // 只展示前 50 条，剩下的给数量。
      const shown = actions.slice(0, 50)
      return h('div', null, steps,
        h('section', { style: P.card },
          h('p', { style: P.muted },
            T('applySummary', '共 {n} 个动作。这一步只预览，不连网；点下面的按钮才真正写线上。')
              .replace('{n}', actions.length)),
          h('table', { style: P.planTable },
            h('thead', null, h('tr', null,
              h('th', { style: P.planTh }, '#'),
              h('th', { style: P.planTh }, T('colOp', '动作')),
              h('th', { style: P.planTh }, T('colTarget', '目标')),
              h('th', { style: P.planTh }, T('colCount', '条数')))),
            h('tbody', null, ...shown.map((s, i) => h('tr', { key: i },
              h('td', { style: P.planTd }, String(i + 1)),
              h('td', { style: P.planTd }, String(s.op || '')),
              h('td', { style: P.planTd },
                s.op === 'kb_batch_add'
                  ? T('targetKb', '知识库 ') + String((s.args && s.args.topic_id) || '')
                  : String((s.args && (s.args.note_id || (s.args.tags || []).join(','))) || '')),
              h('td', { style: P.planTd },
                s.op === 'kb_batch_add' ? String(((s.args && s.args.note_ids) || []).length) : '1'))))),
          actions.length > shown.length
            ? h('p', { style: { ...P.muted, marginTop: 6 } },
                T('moreRows', '…还有 {n} 个动作未展开').replace('{n}', actions.length - shown.length))
            : null,
          h('p', { style: P.dirLine }, T('planFile', '计划文件：') + (plan.planPath || '（未写入磁盘）'))),
        bar,
        resultCard,
        apply.undo ? renderUndo(T, h, P, apply.undo, apply) : null)
    }
    /**
     * 撤销区：列出可回退的批次，双点确认才执行。
     *
     * 为何不是一颗“撤销”按钮：
     *   · 面板会误触，而“上一步”是隐式的（可能是别处改的）；
     *   · 一次可能改过好几批，必须让用户挑是哪一批；
     *   · 撤销干跑和真写分开，避免“点一下就把几百条退回”。
     */
    function renderUndo(T, h, P, undo, apply) {
      // undos 的形状是 { phase, list, error }，不是 { data: { list } }。
      // 早期写成 undo.data.list，导致即使有批次也永远显示“没有可撤销”——
      // 界面看着正常、功能完全失效，典型静默错误。
      const list = undo.list || []
      const open = list.filter((x) => x.status === 'open')
      // 已撤销的批次也要露出（只读展示），否则用户会以为记录丢了；
      // 但不能给按钮——已撤销的再点只会报错，是噪声。
      const done = list.filter((x) => x.status !== 'open')

      const head = h('div', { style: { ...P.sgHead, marginTop: 16 } },
        h('h2', { style: { ...P.cardTitle, marginBottom: 0 } }, T('undoTitle', '撤销')),
        h('span', { style: { ...P.muted, fontSize: 11 } },
          T('undoSub', '只还原知识库/标签归属，不删笔记')))

      if (undo.phase === 'loading') {
        return h('section', { style: { ...P.card, marginTop: 12 } }, head,
          h('p', { style: P.muted }, T('undoLoading', '正在读撤销记录…')))
      }
      if (undo.phase === 'error') {
        return h('section', { style: { ...P.card, marginTop: 12 } }, head,
          h('p', { style: { ...P.muted, color: 'var(--dsw-alias-state-error-primary)' } },
            T('undoFail', '读撤销记录失败：') + (undo.error || '')))
      }
      // 把「已撤销」列表做成一个可复用片段：
      // 没 open 批次时也要显示（否则用户以为记录全消失了）。
      const doneBlock = done.length
        ? h('div', { style: { marginTop: 8 } },
            h('div', { style: { ...P.muted, fontSize: 11 } },
              T('undoDoneList', '已撤销的批次：')),
            done.slice(0, 6).map((u) => h('div', {
              key: 'd-' + u.file,
              style: { fontSize: 11, opacity: 0.6, padding: '2px 0' },
            }, '· ' + (u.createdAt || '').replace('T', ' ').slice(0, 19)
              + '　' + T('undoNotes', '{n} 条').replace('{n}', u.noteCount)
              + '　' + T('undoStatusUndone', '已撤销'))))
        : null

      if (!open.length) {
        return h('section', { style: { ...P.card, marginTop: 12 } }, head,
          h('p', { style: P.muted }, T('undoNone',
            '没有可撤销的批次。每次真写前会自动拍一份归属快照，撤销就靠它。')),
          doneBlock)
      }

      return h('section', { style: { ...P.card, marginTop: 12 } }, head,
        h('p', { style: { ...P.muted, fontSize: 11.5 } }, T('undoHint',
          '下到将要执行的第一步是干跑，不会发包。确认清单对再点真撤销。')),
        open.slice(0, 12).map((u) => h('div', {
          key: u.file,
          style: { display: 'flex', alignItems: 'center', gap: 8, padding: '5px 2px',
            borderBottom: '1px solid var(--dsw-alias-border-l2)' },
        },
          h('span', { style: { ...P.muted, fontSize: 11.5, flex: '0 0 auto' } },
            (u.createdAt || '').replace('T', ' ').slice(0, 19)),
          h('span', { style: { ...P.chip, flex: '0 0 auto' } },
            T('undoNotes', '{n} 条').replace('{n}', u.noteCount)),
          h('span', { style: { flex: 1, fontSize: 11, opacity: 0.7,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, u.file),
          h('button', {
            style: P.btn,
            disabled: apply.undoBusy,
            onClick: () => apply.onUndo(u.path, true),
          }, T('undoDry', '干跑')),
          h('button', {
            style: { ...P.btn, ...P.danger },
            disabled: apply.undoBusy,
            onClick: () => {
              // 双点确认：第一下只要求确认，第二下才真执行（和真写一致）
              if (!apply.undoArmed || apply.undoArmed !== u.file) {
                apply.setUndoArmed(u.file)
              } else {
                apply.setUndoArmed(null)
                apply.onUndo(u.path, false)
              }
            },
          }, apply.undoArmed === u.file
            ? T('undoRealNow', '确认撤销')
            : T('undoRealArm', '我要撤销 → 再点一次')))),
        apply.undoBusy
          ? h('p', { style: P.muted }, T('undoRunning', '正在撤销…'))
          : null,
        apply.undoResult
          ? h('pre', { style: { ...P.logPre, marginTop: 8 } },
              apply.undoResult.ok
                ? (apply.undoResult.output || T('undoDone', '完成'))
                : (T('undoErr', '失败：') + (apply.undoResult.error || '')))
          : null,
        doneBlock)
    }

    /**
     * 「AI 动作」页：发芽 / 审问 / 连线。
     * 「AI 动作」页：发芽 / 审问 / 连线。
     *
     * 设计要点（为何长这样）：
     *  · 平台只开了 GET /resource/note/sprout，**没有生成接口**（POST 404），
     *    所以这里不是「一键生成」，而是：取素材 → 拼提示词 → 交给会话里的 AI。
     *  · 每个按钮绑一份**可编辑的提示词**。点之前能看见它会怎么问 AI，
     *    否则用户无法预期结果，也不会信任它。
     *  · 结果只展示，不写回笔记。改正文不可撤销（见 docs/UNDO-DESIGN.md §7）。
     */
    /**
     * 「从分类调整带入」的结果区。
     *
     * 为何不直接填第一条：一个「讲」下可能几十条笔记，默默取第一条
     * 会让人以为选的就是自己勾的那个。必须列出来让人点。
     */
    function renderAiPick(T, h, P, pick, ctl) {
      const p = pick || { phase: 'idle', notes: [], error: '' }
      if (p.phase === 'idle') return null
      if (p.phase === 'loading') {
        return h('p', { style: { ...P.muted, fontSize: 11.5 } },
          T('lecNotesLoading', '正在读这一讲的笔记…'))
      }
      if (p.phase === 'error') {
        return h('p', { style: { ...P.muted, fontSize: 11.5, color: 'var(--dsw-alias-state-error-primary)' } },
          T('aiPickFail', '带入失败：') + String(p.error || ''))
      }
      return h('div', { style: { marginTop: 8 } },
        h('div', { style: P.cardTitle }, T('aiPickTitle', '选一条笔记')),
        h('p', { style: { ...P.muted, fontSize: 11 } },
          T('aiPickSub', '这次勾选解析出 {n} 条笔记，点一条填进去。').replace('{n}', p.notes.length)),
        h('div', null, p.notes.slice(0, 12).map((n, i) => h('div', {
          key: 'ap-' + i, style: P.rowLine,
        },
          h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden',
            textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
            (n.title || '(无标题)').slice(0, 60)),
          h('span', { style: { ...P.muted, fontVariantNumeric: 'tabular-nums' } },
            String(n.note_id)),
          h('button', { style: { ...P.btn, padding: '2px 8px', fontSize: 11 },
            onClick: () => ctl.setNoteId(String(n.note_id)) },
            T('aiPickUse', '用它'))))))
    }

    function renderAI(T, h, P, ai, ctl) {
      const head = h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 } },
        h('h2', { style: { ...P.cardTitle, margin: 0 } }, T('aiTitle', 'AI 动作')),
        h('span', { style: { ...P.muted, fontSize: 11.5 } },
          T('aiSub', '发芽 / 审问 / 连线：取素材 + 可改的提示词，结果不自动写回')))

      // 与自动归类的分工：这页只读、不写线上；要成批归类去另一页。
      const cross = h('p', { style: { ...P.muted, fontSize: 11 } },
        T('aiSeeAuto', '想一次把未归库的笔记成批归好？那会写线上，去「批量归类」。'),
        h('button', { style: { ...P.btn, marginLeft: 6, padding: '2px 8px', fontSize: 11 },
          onClick: () => ctl.go && ctl.go('auto') }, T('aiGoAuto', '打开批量归类 →')))
      const noteId = ctl.noteId || ''
      const input = h('section', { style: { ...P.card, marginBottom: 12 } },
        h('p', { style: P.muted }, T('aiHow',
          '两条路都行：直接填笔记 id；或去「分类调整」勾一个「讲」，回来点下面的「从「分类调整」带入」。')),
        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } },
          h('input', {
            style: { ...P.input, width: 220 },
            placeholder: T('aiNoteIdPh', '笔记 id（数字）'),
            value: noteId,
            onChange: (e) => ctl.setNoteId(e.target.value.trim()),
          }),
          h('button', {
            style: { ...P.btn, ...P.primary },
            disabled: !/^\d{6,}$/.test(noteId) || ctl.packBusy,
            onClick: () => ctl.loadPack(),
          }, ctl.packBusy ? T('aiPacking', '正在取素材…') : T('aiLoadPack', '取素材包')),
          h('button', {
            style: P.btn,
            disabled: !/^\d{6,}$/.test(noteId) || ctl.sproutBusy,
            onClick: () => ctl.checkSprout(),
          }, T('aiCheckSprout', '查平台发芽')),
          h('button', {
            style: P.btn,
            onClick: () => ctl.pickFromTree(),
          }, T('aiPickFromTree', '从「分类调整」带入选中的讲'))),
        h('p', { style: { ...P.muted, fontSize: 11 } }, T('aiPickHint',
          '不用手填 ID：去「分类调整」勾一个「讲」，再回来点上面的「从「分类调整」带入」。')),
        ai.sprout && ai.sprout.checked
          ? h('p', { style: P.dirLine },
              ai.sprout.hasSprout
                ? T('aiSproutHas', '平台侧已有发芽内容，已取回。')
                : T('aiSproutNone', '平台侧还没有发芽。要生成，用下面的按钮由 AI 做；或在得到 App 里点发芽。'))
          : null,
        renderAiPick(T, h, P, ai.pick, ctl))

      if (ai.pack && ai.pack.pack) {
        const pk = ai.pack.pack
        // 素材包摘要：让用户确认「AI 看到了什么」，而不是黑箱
        const packView = h('section', { style: { ...P.card, marginBottom: 12 } },
          h('h2', { style: P.cardTitle }, T('aiPackTitle', '素材包（AI 会看到这些）')),
          h('div', { style: P.chipWrap },
            h('span', { style: P.chip }, T('aiPackCenter', '中心：') + (pk.center.title || '').slice(0, 24)),
            h('span', { style: P.chip }, T('aiPackSiblings', '同系列：') + pk.stats.siblings),
            h('span', { style: P.chip }, T('aiPackRelated', '跨系列相关：') + pk.stats.related),
            (pk.keywords || []).map((k) => h('span', { key: 'kw' + k, style: P.chip }, k))),
          pk.siblings.length
            ? h('div', { style: { marginTop: 8 } },
                h('div', { style: { ...P.muted, fontSize: 11 } }, T('aiSibTitle', '同系列的讲：')),
                pk.siblings.map((s) => h('div', { key: s.note_id, style: { ...P.dirLine, marginTop: 2 } },
                  '· ' + (s.title || '').slice(0, 60))))
            : null,
          pk.related.length
            ? h('div', { style: { marginTop: 8 } },
                h('div', { style: { ...P.muted, fontSize: 11 } }, T('aiRelTitle', '跨系列相关（命中词）：')),
                pk.related.map((r) => h('div', { key: r.note_id, style: { ...P.dirLine, marginTop: 2 } },
                  '· [' + (r.course || '').slice(0, 12) + '] ' + (r.title || '').slice(0, 40)
                  + ' — ' + (r.matched || []).join('/'))))
            : null)

        const acts = (ai.data && ai.data.actions) || []
        const prompts = (ai.data && ai.data.prompts) || {}
        const btnRow = h('section', { style: { ...P.card, marginBottom: 12 } },
          h('h2', { style: P.cardTitle }, T('aiActsTitle', '动作（每个按钮绑一份提示词）')),
          h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
            acts.map((a) => h('button', {
              key: a.id,
              style: { ...P.btn, ...(a.id === ctl.activeAction ? P.primary : null) },
              onClick: () => ctl.setActiveAction(a.id),
              title: a.hint || '',
            }, a.label || a.id))),
          ctl.activeAction && prompts[((acts.find((x) => x.id === ctl.activeAction) || {}).prompt)]
            ? h('div', { style: { marginTop: 10 } },
                h('div', { style: { ...P.muted, fontSize: 11, marginBottom: 4 } },
                  T('aiPromptLabel', '它会这样问 AI（可在 dataDir/prompts 里改）：')),
                h('pre', { style: { ...P.logPre, maxHeight: 200 } },
                  prompts[(acts.find((x) => x.id === ctl.activeAction) || {}).prompt] || ''))
            : null,
          ctl.activeAction
            ? h('div', { style: { marginTop: 10, display: 'flex', gap: 8 } },
                h('button', {
                  style: { ...P.btn, ...P.primary },
                  onClick: () => ctl.buildPayload(),
                }, T('aiBuild', '拼好发给 AI 的内容')),
                h('span', { style: { ...P.muted, fontSize: 11, alignSelf: 'center' } },
                  T('aiBuildHint', '复制后粘到会话里，或直接说「用这个跑一次」')))
            : null)

        return h('div', null, head, cross, input, ai.sprout && ai.sprout.checked ? null : null, packView, btnRow,
          ctl.payload
            ? h('section', { style: P.card },
                h('h2', { style: P.cardTitle }, T('aiPayloadTitle', '要发给 AI 的内容')),
                h('button', { style: { ...P.btn, marginBottom: 8 }, onClick: () => ctl.copyPayload() },
                  T('aiCopy', '复制')),
                h('pre', { style: P.logPre }, ctl.payload))
            : null)
      }

      if (ai.packBusy) {
        return h('div', null, head, cross, input,
          h('section', { style: P.card }, h('p', { style: P.muted }, T('aiPacking2', '正在扫本地镜像找相关上下文…'))))
      }
      if (ai.packError) {
        return h('div', null, head, cross, input,
          h('section', { style: P.card },
            h('p', { style: { ...P.muted, color: 'var(--dsw-alias-state-error-primary)' } },
              T('aiPackFail', '取出失败：') + ai.packError)))
      }
      return h('div', null, head, cross, input,
        h('section', { style: P.card },
          h('p', { style: P.muted }, T('aiIdle', '先填一个笔记 id 并点「取素材包」。只有素材包存在时，按钮才会出现。'))))
    }

    /**
     * 「自动归类」页。
     *
     * 这一页存在的理由：2055 条没归库的笔记，靠「分类调整」里手勾「讲」需要
     * 几百次点击，实际上不可能完成。自动化能做的事必须先被看见、再被确认。
     * 所以这里是三步而非一键：生成计划（只算）→ 看清单（人看）→ 干跑/真写（闸门）。
     */
    function renderAuto(T, h, P, ap, ctl) {
      const head = h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 } },
        h('h2', { style: { ...P.cardTitle, margin: 0 } }, T('autoTitle', '自动归类')),
        h('span', { style: { ...P.muted, fontSize: 11.5 } },
          T('autoSub', '按作者 / 训练营 / 大课程成批归库，只生成计划')))

      // 说明只留一句：规则细节不是首次要看的，真要查有 README/ROADMAP。
      const explain = h('section', { style: { ...P.card, marginBottom: 12 } },
        h('p', { style: P.muted }, T('autoWhy',
          '按作者系列 / 训练营 / 大课程，把未归库的笔记成批归库。只算、不写；生成后去「确认执行」干跑再真写。')),
        h('div', { style: { marginTop: 10, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } },
          h('button', {
            style: { ...P.btn, ...P.primary },
            disabled: ap.phase === 'building',
            onClick: () => ctl.onAutoPlan(),
          }, ap.phase === 'building'
            ? T('autoBuilding', '正在生成计划…')
            : T('autoBuild', '生成归类计划')),
          ctl.inv && ctl.inv.data
            ? h('span', { style: { ...P.muted, fontSize: 11 } },
                T('autoScope', '当前可归类：{n} 条未归库。')
                  .replace('{n}', ctl.inv.data.untopiced))
            : null))

      // 与 AI 动作的分工写清楚，避免用户以为重复：这页写线上，那页只读。
      const cross = h('p', { style: { ...P.muted, fontSize: 11, marginTop: 8 } },
        T('autoSeeAI', '只想让 AI 帮你想、不想它改分类？去「AI 帮我想」。'),
        h('button', { style: { ...P.btn, marginLeft: 6, padding: '2px 8px', fontSize: 11 },
          onClick: () => ctl.goOrganize && ctl.goOrganize('ai') }, T('autoGoAI', '打开 AI 动作 →')))
      if (ap.phase === 'idle') {
        return h('div', null, head, explain, cross,
          h('section', { style: P.card },
            h('p', { style: P.muted }, T('autoIdle', '点上面的按钮生成计划。生成只是算一遍本地镜像，不联网、不改线上。'))))
      }
      if (ap.phase === 'building') {
        return h('div', null, head, explain, cross,
          h('section', { style: P.card },
            h('p', { style: P.muted }, T('autoLoading', '正在扫 4000+ 个文件头并按规则分组…'))))
      }
      if (ap.phase === 'error') {
        return h('div', null, head, explain, cross,
          h('section', { style: P.card },
            h('p', { style: { ...P.muted, color: 'var(--dsw-alias-state-error-primary)' } },
              T('autoFail', '生成失败：') + ap.error)))
      }

      const d = ap.data || {}
      const groups = d.groups || []
      const sum = d.summary || {}
      const max = groups.length ? groups[0].count : 1

      return h('div', null, head, explain, cross,
        h('div', { style: P.statRow },
          h(Stat, { label: T('autoStatGroups', '拟建知识库'), value: groups.length,
            hint: T('autoStatGroupsHint', '成规模的组') }),
          h(Stat, { label: T('autoStatMove', '将归位'), value: sum.notes_to_move || 0,
            hint: T('autoStatMoveHint', '条笔记') }),
          h(Stat, { label: T('autoStatKeep', '不动'), value: sum.notes_untouched || 0,
            hint: T('autoStatKeepHint', '零碎目录，保留原样') }),
          h(Stat, { label: T('autoStatActions', '动作数'), value: sum.actions || 0,
            hint: T('autoStatActionsHint', '干跑后再真写') })),

        h('section', { style: { ...P.card, marginTop: 14 } },
          h('h2', { style: P.cardTitle }, T('autoGroupsTitle', '会建成这些知识库')),
          groups.map((g, i) => h('div', { key: 'g' + i, style: { marginBottom: 9 } },
            h(RankRow, { name: g.name, count: g.count, max }),
            h('div', { style: { ...P.muted, fontSize: 11, paddingLeft: 2 } },
              Object.entries(g.courses || {}).slice(0, 4)
                .map(([k, v]) => k + ' ' + v).join('　·　'))))),

        // 不动的不再单独一大卡：一句话交代即可，想看清单去干跑。
        Object.keys(d.skipped_sample || {}).length
          ? h('p', { style: { ...P.muted, marginTop: 10, fontSize: 11.5 } },
              T('autoSkipOne', '其余零碎目录（平均 1.7 条）保持原样，不建库。'))
          : null,

        h('section', { style: { ...P.card, marginTop: 14 } },
          h('h2', { style: P.cardTitle }, T('autoNextTitle', '下一步')),
          h('p', { style: P.muted }, T('autoNext',
            '计划已生成（只算了，没写）。去「确认执行」：先干跑看清单，再真写，写完可撤销。')),
          h('p', { style: P.dirLine }, d.planPath || ''),
          h('div', { style: { marginTop: 10 } },
            h('button', {
              style: { ...P.btn, ...P.primary },
              onClick: () => ctl.goApply(),
            }, T('autoGoApply', '去「确认执行」干跑 →')))))
    }

    /** 「执行日志」页。 */
    function renderLog(T, h, P, log, reload) {
      const head = h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 } },
        h('h2', { style: { ...P.cardTitle, margin: 0 } }, T('logTitle', '执行日志')),
        log.file
          ? h('span', { style: { ...P.muted, fontSize: 11 } },
              log.file + (log.total != null ? ` · ${log.total} 条` : ''))
          : null,
        reload
          ? h('button', { style: { ...P.btn, marginLeft: 'auto' }, onClick: reload },
              T('logReload', '刷新'))
          : null)

      if (log.phase === 'loading') {
        return h('section', { style: P.card }, head,
          h('p', { style: P.muted }, T('logLoading', '正在读日志…')))
      }
      if (log.phase === 'error') {
        return h('section', { style: P.card }, head,
          h('p', { style: { ...P.muted, color: 'var(--dsw-alias-state-error-primary)' } },
            T('logFail', '读日志失败：') + log.error))
      }
      const lines = log.lines || []
      if (!lines.length) {
        return h('section', { style: P.card }, head,
          h('p', { style: P.muted },
            T('logEmpty', '还没有执行记录。所有写操作都会落到 <数据目录>/logs/ 下的审计文件。')))
      }
      return h('section', { style: P.card }, head,
        h('pre', { style: P.logPre }, lines.join('\n')))
    }

    /** 工作台自己的样式（与设置面板的 S 分开，避免互相干扰）。 */
    function panelStyles() {
      const bd = '1px solid var(--dsw-alias-border-l2)'
      const txt2 = 'var(--dsw-alias-label-secondary)'
      return {
        root: {
          display: 'flex', flexDirection: 'column', height: '100%',
          minHeight: 0, boxSizing: 'border-box',
          padding: '18px 20px 0',
          // macOS 的窗口红绿灯是浮在内容上的，平台给了一个净空变量；
          // 不加上就会被压住顶部（平台自己的 Plugins 页也这么做）。
          // Windows 下该变量通常不存在，fallback 0 不影响。
          paddingTop: 'calc(18px + var(--dsh-frame-top-clearance, 0px))',
          color: 'var(--dsw-alias-label-primary)',
        },
        header: { display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 14 },
        title: { margin: 0, fontSize: 17, fontWeight: 600, lineHeight: 1.3 },
        subtitle: { margin: '4px 0 0', fontSize: 12, lineHeight: 1.5, color: txt2 },
        pill: {
          flexShrink: 0, fontSize: 11, padding: '3px 9px', borderRadius: 999,
          background: 'var(--dsw-alias-bg-layer-2)',
          color: txt2, border: bd,
        },
        // 场景导航：一行「我要…」，把用户的目标直接换成页签。
        scenBar: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 10 },
        scenLabel: { fontSize: 11.5, color: txt2 },
        scenChip: {
          font: 'inherit', fontSize: 11.5, cursor: 'pointer',
          padding: '3px 10px', borderRadius: 999,
          border: bd, background: 'transparent', color: txt2,
        },
        scenChipActive: {
          background: 'var(--dsw-alias-interactive-bg-hover)',
          color: 'var(--dsw-alias-label-primary)', fontWeight: 600,
        },
        // 分段控件：一整条底槽 + 选中项浮起。
        // 与 scenChip（胶囊）故意区分：胶囊是「跳到另一个地方」，
        // 分段是「在原地换一种看法」，形状不一样才不会误点。
        segBar: {
          display: 'flex', alignItems: 'stretch', gap: 2,
          padding: 2, marginBottom: 12, borderRadius: 8,
          background: 'var(--dsw-alias-bg-layer-1)',
          border: bd,
        },
        segItem: {
          flex: '1 1 0', minWidth: 0, font: 'inherit', fontSize: 12,
          cursor: 'pointer', padding: '5px 8px', borderRadius: 6,
          border: 'none', background: 'transparent', color: txt2,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        },
        segItemOn: {
          background: 'var(--dsw-alias-bg-layer-3)',
          color: 'var(--dsw-alias-label-primary)', fontWeight: 600,
        },
        tabs: { display: 'flex', gap: 4, borderBottom: bd },
        tab: {
          appearance: 'none', border: 'none', background: 'transparent',
          color: txt2, padding: '8px 12px', fontSize: 13, cursor: 'pointer',
          borderBottom: '2px solid transparent', marginBottom: -1,
        },
        tabActive: {
          color: 'var(--dsw-alias-label-primary)',
          borderBottom: '2px solid var(--dsw-alias-brand-primary)', fontWeight: 600,
        },
        body: { flex: 1, minHeight: 0, overflow: 'auto', paddingTop: 14, paddingBottom: 20 },
        card: {
          border: bd, borderRadius: 10, padding: 16,
          background: 'var(--dsw-alias-bg-layer-2)',
        },
        // 就地面板用的小块：比 card 更轻，嵌在树里不抢视觉。
        cardInset: {
          border: bd, borderRadius: 8, padding: '8px 10px',
          background: 'var(--dsw-alias-bg-layer-1)',
        },
        cardTitle: { margin: '0 0 8px', fontSize: 14, fontWeight: 600 },
        // —— 按钮 / 表单控件 ——
        btn: {
          font: 'inherit', fontSize: 12, cursor: 'pointer',
          padding: '5px 12px', borderRadius: 6,
          border: bd, background: 'var(--dsw-alias-button-elevated-fill)',
          color: 'inherit', whiteSpace: 'nowrap',
        },
        primary: {
          background: 'var(--dsw-alias-brand-primary)',
          color: 'var(--dsw-alias-label-primary-foreground)', border: 'none',
        },
        danger: {
          background: 'var(--dsw-alias-state-error-primary)',
          color: 'var(--dsw-alias-label-primary-foreground)', border: 'none',
        },
        input: {
          font: 'inherit', fontSize: 12, padding: '4px 8px',
          borderRadius: 6, border: bd,
          // 不用 transparent + inherit：select 的 option 颜色由系统决定，
          // 透明底会让「文字色 == 底色」（用户实测看不清）。
          background: 'var(--dsw-alias-bg-layer-1)',
          color: 'var(--dsw-alias-label-primary)',
          outline: 'none',
        },
        // select 需要单独给 option 指定颜色，否则下拉展开后仍是系统默认
        // option 颜色：浏览器默认用系统配色，跟主题可能撞车；显式指定
        option: {
          background: 'var(--dsw-alias-bg-layer-1)',
          color: 'var(--dsw-alias-label-primary)',
        },
        // select 需要单独给 option 指定颜色，否则下拉展开后仍是系统默认
        select: {
          font: 'inherit', fontSize: 12, padding: '4px 8px',
          borderRadius: 6, border: bd,
          background: 'var(--dsw-alias-bg-layer-1)',
          color: 'var(--dsw-alias-label-primary)',
          outline: 'none', maxWidth: '100%',
        },
        muted: { margin: 0, fontSize: 12.5, lineHeight: 1.6, color: txt2 },

        // ── 数据页样式 ─────────────────────────────────────
        statRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 },
        // rowLine / boolRow 之前一直在用却没定义，取到的是 undefined，
        // 于是「一行一条」的布局根本没生效（不报错，只是挤成一团）。
        rowLine: { display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0' },
        boolRow: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' },
        stat: {
          border: bd, borderRadius: 10, padding: '12px 14px',
          background: 'var(--dsw-alias-bg-layer-2)',
        },
        statTone: {
          warn: { borderColor: 'var(--dsw-alias-state-warn-primary)' },
          ok: { borderColor: 'var(--dsw-alias-state-success-primary)' },
        },
        // 状态文字样式。之前 renderPkmSearch / renderOwnerDist 直接写了 P.ok / P.warn，
        // 但这两个键从来没定义过 —— 取到 undefined，样式被静默忽略（不报错、只是没颜色）。
        // 这类「用了不存在的键」不崩却也不生效，正是最难看出来的一种缺陷。
        ok: { margin: 0, fontSize: 12.5, lineHeight: 1.6, color: 'var(--dsw-alias-state-success-primary)' },
        warn: { margin: 0, fontSize: 12.5, lineHeight: 1.6, color: 'var(--dsw-alias-state-warn-primary)' },
        statValue: { fontSize: 22, fontWeight: 600, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' },
        statLabel: { marginTop: 2, fontSize: 11.5, color: txt2 },
        statHint: { marginTop: 1, fontSize: 10.5, color: txt2, opacity: 0.75 },

        rankRow: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 },
        rankName: {
          flex: '0 0 42%', fontSize: 12, minWidth: 0,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        },
        rankBarWrap: {
          flex: 1, height: 6, borderRadius: 3, overflow: 'hidden',
          background: 'var(--dsw-alias-interactive-bg-hover)',
        },
        rankBar: {
          height: '100%', borderRadius: 3,
          background: 'var(--dsw-alias-brand-primary)',
        },
        rankCount: {
          flex: '0 0 auto', fontSize: 11.5, color: txt2,
          fontVariantNumeric: 'tabular-nums', minWidth: 32, textAlign: 'right',
        },

        chipWrap: { display: 'flex', flexWrap: 'wrap', gap: 6 },
        chip: {
          fontSize: 11, padding: '3px 8px', borderRadius: 6,
          background: 'var(--dsw-alias-interactive-bg-hover)',
          color: txt2, border: bd, fontVariantNumeric: 'tabular-nums',
        },

        dirLine: { marginTop: 14, fontSize: 11, color: txt2, opacity: 0.7, wordBreak: 'break-all' },

        sgHead: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 },
        badge: {
          fontSize: 10.5, padding: '2px 7px', borderRadius: 5,
          background: 'var(--dsw-alias-interactive-bg-hover)',
          color: txt2, border: bd,
        },
        badgeNum: {
          fontSize: 10.5, padding: '2px 7px', borderRadius: 5, color: txt2,
          fontVariantNumeric: 'tabular-nums',
        },
        sgTitle: { margin: '0 0 4px', fontSize: 13, fontWeight: 600, lineHeight: 1.45 },

        // —— 层级树（分类调整页）——
        // 行高 26px 是权衡结果：太小点不准，太大一屏只能看十几行，
        // 而这个面板要能一屏扫完一个目录。
        treeBox: {
          border: bd, borderRadius: 8, overflow: 'auto',
          maxHeight: 'calc(100vh - 300px)', minHeight: 200,
          background: 'var(--dsw-alias-bg-layer-1)',
        },
        // 分组标题：把「我的知识库 / 待归类 / 电子书书架」三种语义隔开，
        // 否则 122 个顶层节点平铺在一起，看不出哪些是自己建的。
        groupLabel: {
          display: 'flex', alignItems: 'baseline', gap: 8,
          padding: '10px 8px 3px', fontSize: 11, fontWeight: 600,
          color: txt2, letterSpacing: '0.02em',
        },
        groupHint: { fontSize: 10.5, fontWeight: 400, color: txt2, opacity: 0.7 },
        treeRow: {
          display: 'flex', alignItems: 'center', gap: 6,
          minHeight: 26, paddingRight: 8, fontSize: 12.5,
          borderBottom: '1px solid var(--dsw-alias-border-l2)',
        },
        treeChev: { flex: '0 0 12px', fontSize: 10, color: txt2, opacity: 0.8 },
        treeCheck: { flex: '0 0 14px', fontSize: 12, color: txt2 },
        treeIcon: { flex: '0 0 auto', fontSize: 12 },
        treeName: {
          flex: 1, minWidth: 0,
          // 左栏只给 30%，标题太长就换行（不截断）
          whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.4,
        },
        treeCount: {
          flex: '0 0 auto', fontSize: 11, color: txt2,
          fontVariantNumeric: 'tabular-nums',
        },
        selBar: {
          display: 'flex', alignItems: 'center', gap: 8,
          marginTop: 10, padding: '8px 10px', borderRadius: 8,
          background: 'var(--dsw-alias-bg-layer-2)',
          fontSize: 12,
        },

        // —— 计划表 ——
        planTable: { width: '100%', borderCollapse: 'collapse', fontSize: 12 },
        planTh: {
          padding: '5px 8px', borderBottom: bd, textAlign: 'left',
          fontSize: 11, color: txt2, fontWeight: 600,
        },
        planTd: {
          padding: '5px 8px', borderBottom: bd,
          verticalAlign: 'top', wordBreak: 'break-word',
        },
        logPre: {
          margin: 0, padding: 10, borderRadius: 8, border: bd,
          fontSize: 11.5, lineHeight: 1.6, overflow: 'auto',
          maxHeight: 'calc(100vh - 300px)', whiteSpace: 'pre-wrap',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        },
      }
    }
    const P = panelStyles()

    /** 单个配置字段控件。value/dirty 来自 GetnoteSettingsSection 的草稿状态。 */
    function Field({ f, t, value, dirty, configured, disabled, onChange }) {
      const label = t(f.label)
      const hint = f.hint ? t(f.hint) : null
      if (f.type === 'bool') {
        return h('div', { style: S.row },
          h('label', { style: S.boolRow },
            h('input', { type: 'checkbox', checked: !!value, disabled,
              onChange: (e) => onChange(f.key, e.target.checked) }),
            h('span', null, label)),
          hint ? h('p', { style: S.hint }, hint) : null)
      }
      // config 里已没有 secret 字段（密钥走 DSH 凭据库），这里只处理普通字段。
      return h('div', { style: S.row },
        h('label', { style: S.label, htmlFor: `gn-${f.key}` }, label),
        h('input', {
          id: `gn-${f.key}`,
          type: f.type === 'number' ? 'number' : 'text',
          step: f.type === 'number' ? 'any' : undefined,
          value: value ?? '',
          disabled,
          style: S.input,
          onChange: (e) => onChange(f.key, e.target.value),
        }),
        hint ? h('p', { style: S.hint }, hint) : null)
    }

    /**
     * 设置页里的「本地镜像现状」块。
     *
     * 为什么在设置里也放一份：侧边栏工作台是新增的 slot 注册，
     * 如果某个 DSH 版本上不生效，这里至少还能看到真实数字，不至于两眼一片黑。
     * 数据和侧边栏用的是同一个 /plugins/getnote/summary 路由。
     */
    function MirrorSummary({ t }) {
      const T = (k, fb) => {
        try { const v = t(k); return (v && v !== k) ? v : fb } catch { return fb }
      }
      const [sum, setSum] = React.useState({ phase: 'loading' })
      React.useEffect(() => {
        let alive = true
        fetch('/plugins/getnote/summary', { credentials: 'same-origin' })
          .then((r) => r.json())
          .then((d) => { if (alive) setSum(d && d.ok ? { phase: 'ready', data: d } : { phase: 'error', error: (d && d.error) || 'failed' }) })
          .catch((e) => { if (alive) setSum({ phase: 'error', error: String((e && e.message) || e) }) })
        return () => { alive = false }
      }, [])

      let inner
      if (sum.phase === 'loading') inner = h('p', { style: S.hint }, T('loading', '正在读取本地镜像…'))
      else if (sum.phase === 'error') inner = h('p', { style: S.hint }, T('loadFail', '读取失败：') + sum.error)
      else if (!sum.data.total) {
        inner = h('div', null,
          h('p', { style: S.hint }, T('overviewTitleEmpty', '本地镜像还是空的。先跑一次下载，Markdown 就会出现在这里。')),
          h('p', { style: { ...S.hint, opacity: 0.7 } }, sum.data.dir))
      } else {
        const d = sum.data
        const pct = Math.round(d.noTopic * 100 / d.total)
        inner = h('div', null,
          h('div', { style: P.statRow },
            h(Stat, { label: T('statTotal', '本地镜像'), value: d.total, hint: T('statTotalHint', '篇 Markdown') }),
            h(Stat, { label: T('statNoTopic', '未归知识库'), value: d.noTopic, hint: pct + '%', tone: pct > 30 ? 'warn' : null }),
            h(Stat, { label: T('statNoTag', '无标签'), value: d.noTag, hint: Math.round(d.noTag * 100 / d.total) + '%', tone: 'ok' })),
          d.courses.length ? h('div', { style: { marginTop: 12 } },
            h('div', { style: { ...P.muted, marginBottom: 6 } }, T('biggestTitle', '最该先动手的地方')),
            d.courses.slice(0, 5).map((x, i) => h(RankRow, {
              key: 'm' + i, name: x.name, count: x.count,
              max: d.courses[0].count,
            }))) : null,
          h('p', { style: P.dirLine }, d.dir))
      }

      return h('div', { style: S.group },
        h('div', { style: S.groupTitle }, T('mirrorTitle', '本地镜像现状')),
        inner)
    }

    /** 设置分区主体：凭据走 remote.credentials（安全），其余走 configForms。 */
    function GetnoteSettingsSection({ t, form, creds }) {
      // 防御：configForms.get() 正常不会返回 undefined（上游总是 new 一个 controller），
      // 但万一 future 重构成返回 undefined，不要整个面板崩掉——给一个空快照。
      const EMPTY_SNAP = { status: 'ready', value: {}, writable: false, revision: 0 }
      const formApi = form || {
        subscribe: () => () => {},
        getSnapshot: () => EMPTY_SNAP,
        mutate: async () => false,
      }
      const snap = React.useSyncExternalStore(
        (cb) => formApi.subscribe(cb),
        () => formApi.getSnapshot() || EMPTY_SNAP,
      )
      const [draft, setDraft] = React.useState(null)   // null = 未开始编辑，跟随 snap
      const [saving, setSaving] = React.useState(false)
      const [saved, setSaved] = React.useState(false)
      const [error, setError] = React.useState(null)

      const ready = snap.status === 'ready' && snap.value && typeof snap.value === 'object'
      const disabled = !ready || !snap.writable || saving

      // 快照 revision 变化（别处改了这个命名空间）时丢弃草稿；保存失败则保留草稿供重试。
      React.useEffect(() => {
        if (!saving) setDraft(null)
      }, [snap.revision, snap.status])
      // —— 凭据状态（安全存储）——
      // remote.credentials.describe(ref) 只返回 {configured, source, writable}，永不返回值。
      // 首次渲染拉一次；保存后重拉。
      const REF_API_KEY = 'GETNOTE_API_KEY'
      const REF_CLIENT_ID = 'GETNOTE_CLIENT_ID'
      const [credState, setCredState] = React.useState({ apiKey: null, clientId: null, loading: true })
      const [keyDraft, setKeyDraft] = React.useState('')
      const [idDraft, setIdDraft] = React.useState('')
      const [credSaving, setCredSaving] = React.useState(false)
      const [credMsg, setCredMsg] = React.useState(null)
      const [credErr, setCredErr] = React.useState(null)

      const readCreds = React.useCallback(async () => {
        if (!creds) { setCredState({ apiKey: null, clientId: null, loading: false }); return }
        try {
          const res = await creds.describe([REF_API_KEY, REF_CLIENT_ID])
          // 兼容两种返回形态：信封 {ok, value} 或裸对象 {ref: info}
          const map = (res && res.ok === true && res.value) ? res.value
            : (res && res.value && typeof res.value === 'object' && !res[REF_API_KEY]) ? res.value
            : res
          if (map && typeof map === 'object') {
            setCredState({
              apiKey: map[REF_API_KEY] || { configured: false, writable: true },
              clientId: map[REF_CLIENT_ID] || { configured: false, writable: true },
              loading: false,
              servicePresent: true,
            })
          } else {
            setCredState({ apiKey: null, clientId: null, loading: false, servicePresent: true })
          }
        } catch { setCredState({ apiKey: null, clientId: null, loading: false }) }
      }, [creds])

      React.useEffect(() => { readCreds() }, [readCreds])

      const saveCreds = async () => {
        if (!creds) return
        setCredSaving(true); setCredErr(null); setCredMsg(null)
        try {
          let wrote = false
          if (keyDraft.trim()) { await creds.set(REF_API_KEY, keyDraft.trim()); wrote = true }
          if (idDraft.trim()) { await creds.set(REF_CLIENT_ID, idDraft.trim()); wrote = true }
          if (!wrote) { setCredMsg(t('credSaved')); setCredSaving(false); return }
          setKeyDraft(''); setIdDraft('')
          await readCreds()
          // 关键：保存后同时刷新接入信息卡。否则卡片还停在保存前的
          // 「凭据未配置 / 会员未知」，你会以为没生效。带 refresh=1 绕过 5s 缓存。
          await fetchStatus(false, true)
          setCredMsg(t('credSaved'))
        } catch (err) {
          setCredErr(t('credFailed'))
        } finally { setCredSaving(false) }
      }

      const clearCreds = async () => {
        if (!creds) return
        setCredSaving(true); setCredErr(null); setCredMsg(null)
        try {
          // 逐个清，单个失败不阻断另一个（比如两个 ref 只有一个存在）。
          const errors = []
          for (const ref of [REF_API_KEY, REF_CLIENT_ID]) {
            try { await creds.unset(ref) } catch (e) { errors.push(ref) }
          }
          await readCreds()
          await fetchStatus(false, true)
          // 全失败才算失败；有存下就报已删除。
          if (errors.length === 2) setCredErr(t('credFailed'))
          else setCredMsg(t('credCleared'))
        } catch { setCredErr(t('credFailed')) }
        finally { setCredSaving(false) }
      }

      const current = (key) => {
        const base = ready ? getPath(snap.value, key) : undefined
        if (draft && Object.prototype.hasOwnProperty.call(draft, key)) return draft[key]
        return base
      }
      const isDirty = (key) => !!(draft && Object.prototype.hasOwnProperty.call(draft, key))
      const onChange = (key, v) => {
        setSaved(false)
        setError(null)
        setDraft((d) => ({ ...(d || {}), [key]: v }))
      }
      const pending = draft ? Object.entries(draft) : []

      // —— 接入信息 ——
      // 从 Host 的 /plugins/getnote/status 拉取（runGn doctor 的原文 + 凭据来源）。
      const [status, setStatus] = React.useState(null)
      const [testing, setTesting] = React.useState(false)
      const fetchStatus = async (live, refresh) => {
        try {
          const qs = []
          if (live) qs.push('live=1')
          if (refresh) qs.push('refresh=1')   // 绕过 Host 的 5s 缓存
          const url = `/plugins/getnote/status${qs.length ? '?' + qs.join('&') : ''}`
          const r = await fetch(url, {
            credentials: 'same-origin',
          })
          if (!r.ok) return null
          const j = await r.json()
          setStatus(j)
          return j
        } catch { return null }
      }
      const onTest = async () => {
        setTesting(true)
        await fetchStatus(true)
        setTesting(false)
      }
      // 首次挂载就拉一次本地检查（不打网络），这样你打开面板立刻能看到
      // API 地址 / 数据目录 / 自检结果。点「测试连接」才会带 live=1 打真网络。
      React.useEffect(() => { fetchStatus(false) }, [])

      const onSave = async () => {
        if (!pending.length) { setSaved(true); return }
        setSaving(true)
        setError(null)
        try {
          // 逐个字段写：清空 = unset（回落默认值，不写入空串）
          const ops = []
          for (const [key, raw] of pending) {
            const f = FIELDS.find((x) => x.key === key)
            if (!f) continue
            const pathArr = key.split('.')
            const empty = raw === '' || raw == null
            if (empty) {
              ops.push({ op: 'unset', path: pathArr })
              continue
            }
            if (f.type === 'number') {
              const n = Number(raw)
              if (!Number.isFinite(n)) throw new Error(`${key}: not a finite number`)
              ops.push({ op: 'set', path: pathArr, value: n })
              continue
            }
            if (f.type === 'bool') {
              ops.push({ op: 'set', path: pathArr, value: !!raw })
              continue
            }
            // configForms.mutate 用 path 数组；media.images 是嵌套路径
            ops.push({ op: 'set', path: pathArr, value: String(raw) })
          }
          if (!ops.length) { setDraft(null); setSaved(true); return }
          // mutate 返回 false 表示 Host 拒绝（冲突或校验失败），此时必须保留草稿
          const ok = await formApi.mutate(ops, snap.revision)
          if (ok) {
            setDraft(null)
            setSaved(true)
          } else {
            setError(t('saveFailed'))
          }
        } catch (err) {
          setError(t('saveFailed'))
        } finally {
          setSaving(false)
        }
      }
      const onDiscard = () => { setDraft(null); setSaved(false) }

      const groups = {}
      for (const f of FIELDS) (groups[f.group] ||= []).push(f)

      // 凭据区块（安全输入）
      const credField = (labelKey, hintKey, value, onChange, state) =>
        h('div', { style: S.row, key: labelKey },
          h('label', { style: S.label, htmlFor: `gn-${labelKey}` }, t(labelKey)),
          h('input', {
            id: `gn-${labelKey}`,
            type: 'password',
            value,
            autoComplete: 'off',
            style: S.input,
            disabled: credSaving || (state && state.writable === false),
            placeholder: state && state.configured ? t('secretPlaceholder') : t('secretEmpty'),
            onChange: (e) => onChange(e.target.value),
          }),
          h('p', { style: S.hint }, t(hintKey)),
          state && state.configured
            ? h('p', { style: S.hint }, `${t('originLabel')}: ${state.source || 'file'}`)
            : null)

      const credBlock = h('div', { style: S.group, id: 'gn-cred' },
        h('h3', { style: S.groupTitle }, t('credTitle')),
        h('p', { style: S.hint }, t('credExplain')),
        credField('apiKey', 'apiKeyHint2', keyDraft, setKeyDraft, credState.apiKey),
        credField('clientId', 'clientIdHint2', idDraft, setIdDraft, credState.clientId),
        h('div', { style: S.footer },
          h('button', { style: { ...S.btn, ...S.primary },
            disabled: credSaving || !creds, onClick: saveCreds },
            credSaving ? t('savingCred') : t('saveCred')),
          // 凭据库空的时候不开放“清除”：unset 对不存在的 ref 会报错，
          // 让你看到一个没头没脑的“失败”。归一化后两个都配好才可点。
          h('button', {
            style: S.danger,
            disabled: credSaving || !creds || !(credState.apiKey && credState.apiKey.configured)
              && !(credState.clientId && credState.clientId.configured),
            onClick: clearCreds },
            t('credClear')),
          credMsg ? h('span', { style: S.status }, credMsg) : null,
          credErr ? h('span', { style: S.bad }, credErr) : null),
        credState.apiKey && credState.apiKey.writable === false
          ? h('p', { style: S.status }, t('credNotWritable')) : null,
        credState.servicePresent === false
          ? h('p', { style: S.bad }, t('credNoService')) : null)

      // 接入信息区块
      const statusBlock = h('div', { style: S.group },
        h('h3', { style: S.groupTitle }, t('statusTitle')),
        h('p', { style: S.hint }, t('statusIntro')),
        h('div', { style: S.footer },
          h('button', { style: S.btn, disabled: testing, onClick: onTest },
            testing ? t('testing') : t('testConn')),
          status
            ? h('span', { style: status.ok ? S.ok : S.bad },
                status.ok ? t('connOk') : t('connFail'))
            : null),
        status
          ? h('div', { style: S.card },
              h('div', { style: S.kv },
                h('span', { style: S.k }, t('originLabel')),
                h('span', { style: S.v }, status.origin || 'none'),
                h('span', { style: S.k }, 'API Key'),
                h('span', { style: S.v }, status.apiKeySet ? '✅' : '—'),
                h('span', { style: S.k }, 'Client ID'),
                h('span', { style: S.v }, status.clientIdSet ? '✅' : '—'),
                h('span', { style: S.k }, t('apiBaseLabel')),
                h('span', { style: S.v }, status.apiBase || '—'),
                h('span', { style: S.k }, t('dataDirLabel')),
                h('span', { style: S.v }, status.dataDir || '—'),
                h('span', { style: S.k }, t('memberLabel')),
                h('span', { style: status.member && status.member.ok ? S.ok : (status.member && status.member.ok === false ? S.bad : S.v) },
                  status.member && status.member.reported
                    ? status.member.text
                    : t('memberUnknown')),
                ...(status.quota && Object.keys(status.quota).length
                  ? Object.keys(status.quota).sort().flatMap((k) => [
                      h('span', { style: S.k, key: 'qk-' + k }, k),
                      h('span', { style: S.v, key: 'qv-' + k }, status.quota[k]),
                    ])
                  : [h('span', { style: S.k, key: 'qk' }, t('quotaLabel')),
                     h('span', { style: S.v, key: 'qv' }, status.live ? t('quotaNone') : t('quotaNeedLive'))])),
              h('pre', { style: S.pre }, status.text || ''))
          : h('p', { style: S.status }, t('noStatus')))

      // 怎么用区块（带「复制说明」按钮：先试 navigator.clipboard，失败则选中文本）
      const [copied, setCopied] = React.useState(false)
      const [copyHint, setCopyHint] = React.useState(null)
      const copyUsage = async () => {
        const lines = [t('usageTitle'), '', t('usageIntro'), '']
        for (let n = 1; n <= 6; n++) lines.push('• ' + t(`usage${n}`))
        lines.push('', t('usageSafety'))
        const textAll = lines.join('\n')
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(textAll)
          } else {
            throw new Error('no clipboard api')
          }
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        } catch {
          // 回退：选中 usage 区域的文本，用户 Ctrl+C 即可
          try {
            const el = document.getElementById('gn-usage')
            if (el) {
              const sel = window.getSelection()
              const range = document.createRange()
              range.selectNodeContents(el)
              sel.removeAllRanges(); sel.addRange(range)
            }
          } catch { /* ignore */ }
          // 回退路径必须明说：此时文本只是被选中，并没进剪贴板。
          // 不说的话你按一下按钮见没反应，会以为复制成功了。
          setCopied(false)
          setCopyHint(t('copiedManual'))
          setTimeout(() => setCopyHint(null), 6000)
        }
      }
      // 数据目录"存在哪·存什么"：不依赖 status（status 拿不到时也要能看）。
      const dirBase = (() => {
        const raw = ready ? getPath(snap.value, 'dataDir') : undefined
        // dataDir 现在默认留空（由代码推导），所以空值时不能显示空白，要显示「默认」说明。
        const d = (typeof raw === 'string' && raw) ? raw : ''
        const abs = /^[A-Za-z]:[\\/]/.test(d) || d.startsWith('/')
        return { raw: d || t('dataDirDefault'), abs, empty: !d }
      })()
      const dataDirExplain = h('div', { style: S.dirBox },
        h('p', { style: S.dirHead }, t('dirHead')),
        h('p', { style: S.dirLine },
          h('span', { style: S.dirK }, t('dirWhere')),
          h('code', { style: S.code }, dirBase.raw)),
        h('p', { style: S.dirLine },
          h('span', { style: S.dirK }, t('dirResolved')),
          h('span', { style: S.dirV },
            dirBase.empty ? t('dirDefaultDerived')
              : (dirBase.abs ? t('dirAbsolute') : t('dirRelToWorkspace')))),
        // 光说「由代码推导」等于没说：用户必须能对上自己机器上的真实路径。
        h('p', { style: S.dirLine },
          h('span', { style: S.dirK }, t('dirExampleLabel')),
          h('span', { style: S.dirV }, t('dirExample'))),
        h('p', { style: S.dirLine },
          h('span', { style: S.dirK }, t('dirWhat')),
          h('span', { style: S.dirV }, t('dirWhatVal'))),
        h('p', { style: S.dirLine },
          h('span', { style: S.dirK }, t('dirMedia')),
          h('span', { style: S.dirV }, t('dirMediaVal'))),
        // 用户实际困惑的点：装完就看到 downloads/ 是空的，以为坏了。
        // 明确告知“什么时候才会生成”。
        h('p', { style: S.dirLine },
          h('span', { style: S.dirK }, t('dirWhen')),
          h('span', { style: S.dirV }, t('dirWhenVal'))))

      // 版本与接口：把「后台连的是什么、什么时候核过」写在面板里，不用去翻 README。
      const versionBlock = h('div', { style: S.group },
        h('h3', { style: S.groupTitle }, t('verTitle')),
        h('div', { style: S.card },
          h('div', { style: S.kv },
            h('span', { style: S.k }, t('verApiLabel')),
            h('span', { style: S.v }, t('verApiVal')),
            h('span', { style: S.k }, t('verMcpLabel')),
            h('span', { style: S.v }, t('verMcpVal')),
            h('span', { style: S.k }, t('verCliLabel')),
            h('span', { style: S.v },
              t('verCliVal').replace('{ver}', VER).replace('{date}', VER_DATE)))))

      const usageBlock = h('div', { style: S.group },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
          h('h3', { style: { ...S.groupTitle, flex: 1 } }, t('usageTitle')),
          h('button', { style: S.btn, onClick: copyUsage },
            copied ? t('copied') : t('copyUsage')),
          copyHint ? h('span', { style: S.hint }, copyHint) : null),
        h('div', { id: 'gn-usage' },
          h('p', { style: S.hint }, t('usageIntro')),
          h('ul', { style: S.ul },
            ...[1, 2, 3, 4, 5, 6].map((n) => h('li', { key: n }, t(`usage${n}`)))),
          h('p', { style: S.note }, t('usageSafety')),
          h('p', { style: S.hint }, t('usageForAI'))))

      // —— 重点速览（放最上面）——
      // 设置页原来一上来就是一堆字段，没人知道哪些是必须的。
      // 这里就三句：①能不能用②去哪用③要注意什么，每条后面带一个跳转锚。
      const keyPoints = h('div', { style: S.keyBox },
        h('p', { style: S.keyHead }, t('kpTitle')),
        h('ul', { style: S.keyList },
          h('li', { style: S.keyItem },
            h('b', null, t('kp1Head')), ' ', t('kp1Body')),
          h('li', { style: S.keyItem },
            h('b', null, t('kp2Head')), ' ', t('kp2Body')),
          h('li', { style: S.keyItem },
            h('b', null, t('kp3Head')), ' ', t('kp3Body')),
          h('li', { style: S.keyItem },
            h('b', null, t('kp4Head')), ' ', t('kp4Body'))),
        h('p', { style: { ...S.hint, marginTop: 8 } },
          t('kpVer').replace('{ver}', VER).replace('{date}', VER_DATE)),
        h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 } },
          h('button', {
            style: { ...S.btn, ...S.primary },
            onClick: () => {
              const el = document.getElementById('gn-cred')
              if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' })
            },
          }, t('kpGoCred')),
          h('button', {
            style: S.btn,
            onClick: () => { if (onTest) onTest() },
            disabled: testing,
          }, testing ? t('testing') : t('kpGoTest')),
          h('button', {
            style: S.btn,
            onClick: () => {
              const el = document.getElementById('gn-usage')
              if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' })
            },
          }, t('kpGoUsage'))))

      return h('div', { style: S.section },
        h('h2', { style: S.h2 }, t('title')),
        h('p', { style: S.p }, t('intro')),
        keyPoints,
        !ready ? h('p', { style: S.status },
          snap.status === 'loading' ? t('loading') : t('unavailable')) : null,
        ready && !snap.writable ? h('p', { style: S.status }, t('readonly')) : null,
        error ? h('p', { style: S.status }, error) : null,
        // 1) 优先展示安全凭据输入
        credBlock,
        // 2) 其余非秘密配置
        ...Object.keys(groups).map((g) =>
          h('div', { style: S.group, key: g },
            h('h3', { style: S.groupTitle }, t(g)),
            ...groups[g].map((f) => h(Field, {
              key: f.key, f, t,
              value: current(f.key), dirty: isDirty(f.key),
              disabled, onChange,
            })),
            // 数据目录组后面直接显示「存在哪、存什么」，不用去猜。
            g === 'groupData' ? h('div', { style: S.pathBox }, dataDirExplain) : null)),
        h('div', { style: S.footer },
          h('button', { style: { ...S.btn, ...S.primary }, disabled: disabled || !pending.length,
            onClick: onSave }, saving ? t('saving') : t('save')),
          h('button', { style: S.btn, disabled: disabled || !pending.length,
            onClick: onDiscard }, t('discard')),
          saved && !pending.length ? h('span', { style: S.status }, t('saved')) : null),
        // 3) 接入信息
        statusBlock,
        // 3.5) 本地镜像现状（降级入口：侧边栏工作台没能显示时，这里也能看到数字）
        h(MirrorSummary, { t }),
        // 4) 版本与接口（后台连的是什么、什么时候核过）
        versionBlock,
        // 5) 给 AI 的指令示例
        usageBlock,
        h('p', { style: S.note }, t('restartHint')),
        h('p', { style: S.note }, t('guideHint')))
    }

    return {
      name: 'getnote',
      inject: ['slots', 'locale', 'configForms', 'remote'],
      apply(ctx) {
        // 文案词典
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'getnote: settings dictionaries')
        const t = ctx.locale.bind(NS)
        // 绑定到本插件行（profile entry id = include:getnote）的共享配置表单
        const form = pickForm(ctx.configForms)
        // 凭据库：remote.credentials 由 @deepseek-ai/dsh-api-settings-controller 暴露。
        // remote 是 inject 里声明的服务，按 Cordis 惯例直接点属性取（官方客户端也是这么写的：
        // ctx.remote.settings.openSettingsDocument）。credentials 是它下面的命名空间，
        // 所以取 ctx.remote.credentials；同时兼容 ctx.get('remote') 这类代理路径。
        const pickCreds = () => {
          const tries = []
          try { if (ctx.remote && ctx.remote.credentials) tries.push(ctx.remote.credentials) } catch { /* service absent */ }
          try { const r = typeof ctx.get === 'function' ? ctx.get('remote') : undefined
                if (r && r.credentials) tries.push(r.credentials) } catch { /* proxy refuses */ }
          try { const c = typeof ctx.get === 'function' ? ctx.get('remote.credentials') : undefined
                if (c) tries.push(c) } catch { /* proxy refuses */ }
          return tries.length ? tries[0] : undefined
        }
        const creds = pickCreds()
        const injected = () => ({ t, form, creds })

        // ── 注册自检 ───────────────────────────────────────────────
        // 旧探针把 ok 写死成 true，于是「无论注册成没成，报表都是 ok」——
        // 只能证明代码跑到了那一行，不能证明任何注册事实，属于自欺。
        // 现在如实记录：register() 有没有抛错、返回的是不是 disposer。
        const __probe = {
          ts: new Date().toISOString(),
          panelId: PANEL_ID,
          slotsApi: {
            inject: typeof ctx.slots.inject === 'function',
            register: typeof ctx.slots.register === 'function',
            entriesOfSlot: typeof ctx.slots.entriesOfSlot === 'function',
            entries: typeof ctx.slots.entries === 'function',
            spec: typeof ctx.slots.spec === 'function',
          },
          locale: NS,
          hasT: typeof t === 'function',
          reg: {},
        }
        const __mark = (key, fn) => {
          try {
            const r = fn()
            __probe.reg[key] = { ok: true, returnsDisposer: typeof r === 'function' }
            return r
          } catch (e) {
            __probe.reg[key] = { ok: false, error: String((e && e.message) || e) }
            throw e
          }
        }

        // 顶层设置侧边栏分区（与「通用」「插件」同级）。
        // 用 ctx.effect 包裹，卸载时注销（与 dsh-rag client.js 一致的写法）。
        ctx.effect(() => ctx.slots.inject('settings.section', () => __mark('settings', () => ctx.slots.register({
          name: 'settings.section',
          id: 'getnote',
          order: 201,
          label: () => t('nav'),
          locale: NS,
          inject: injected,
        }, GetnoteSettingsSection))), 'getnote: settings section')

        // ── 左侧边栏工作台 ───────────────────────────────────────
        // 两个 slot 必须用**同一个 id**：
        //   sidebar.panellist 出图标，main 出内容，id 一致才会互相寻址。
        // 官方已占用 main 的 key：conversation / plugin-manager / schedule，
        // 我们用 'getnote-workbench'，不会覆盖任何东西。
        // 官方写法对照（本轮从 app.asar 实际源码里挖出来的）：
        //   plugins 面板：{ name:'sidebar.panellist', id:PANEL_ID, order:0,  label:()=>t('panel'), locale:NS }
        //   schedule 面板：{ name:'sidebar.panellist', id:PANEL_ID, order:10, locale:MANAGER_NS, label:()=>t('panel') }
        //   main：   { name:'main', key:PANEL_ID, locale:NS, store, inject:()=>({...}) }
        // 两个关键点之前没做对：
        //   1) 都要带 locale，否则 label 的 thunk 不会被重读，且导航行拿不到文字；
        //   2) main 的 inject 要展开成对象（不是函数只返回 t），否则 props 结构不对。
        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => __mark('sidebar', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 55,
          label: () => t('panelName'),
          locale: NS,
        }, GetnoteIcon))), 'getnote: sidebar icon')

        // 包一层**真正的**错误边界。
        //
        // 为什么必须这样：平台的 SlotErrorBoundary 会把渲染期异常吞掉，界面只剩
        // 一片空白，原因只在 DevTools 里。用户看到的就是「点了没反应/空白」。
        // 要拿到真实栈，只能用 React 认的类组件 componentDidCatch ——
        // 不能用 try/catch 包住函数式组件调用：GetnoteWorkbench 内部有
        // useState/useEffect，直接当函数调会把 hooks 挂到错误组件上
        // （报 "Rendered more hooks than during the previous render"），
        // 反而制造新故障。类组件不参与 hooks 规则，是唯一安全位置。
        class GetnoteErrorBoundary extends React.Component {
          constructor(props) {
            super(props)
            this.state = { err: null }
          }
          static getDerivedStateFromError(err) {
            return { err }
          }
          componentDidCatch(err, info) {
            try {
              fetch('/plugins/getnote/report', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({
                  ts: __probe.ts,
                  renderError: String(err && (err.stack || err.message) || err),
                  componentStack: String(info && info.componentStack || ''),
                }),
              }).catch(() => {})
            } catch { /* 上报失败不影响界面 */ }
          }
          render() {
            if (this.state.err) {
              return h('div', { style: { padding: 24, fontSize: 12.5, lineHeight: 1.7 } },
                h('h2', { style: { margin: '0 0 10px', fontSize: 15 } }, 'Mgetbrain 面板渲染失败'),
                h('pre', {
                  style: {
                    margin: '0 0 10px', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                    color: 'var(--dsw-alias-state-error-primary)', font: 'inherit',
                  },
                }, String(this.state.err && (this.state.err.stack || this.state.err.message) || this.state.err)),
                h('p', { style: { margin: 0, color: 'var(--dsw-alias-label-secondary)' } },
                  '这条信息已报给宿主：GET /plugins/getnote/report'))
            }
            return this.props.children
          }
        }
        // 无状态外壳：把边界和真实组件用 createElement 组合，不直接调用组件。
        function GetnoteWorkbenchSafe(props) {
          return h(GetnoteErrorBoundary, null, h(GetnoteWorkbench, props))
        }
        ctx.effect(() => ctx.slots.inject('main', () => __mark('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ t }),
        }, GetnoteWorkbenchSafe))), 'getnote: main panel')

        // 上报注册结果，给 Agent 做黑盒验证用（失败了不影响界面）。
        //
        // 为什么要采两次：slots.inject 的回调可能在槽被声明之前就跑，
        // 此时 entriesOfSlot 返回空数组是正常的（槽还不存在）。只有等平台把
        // sidebar 槽树声明完再采，才能区分「我没注册上」和「时机太早」。
        const __sample = (tag) => {
          __probe[tag] = {}
          try {
            const list = ctx.slots.entriesOfSlot('sidebar.panellist')
            __probe[tag].panellist = {
              total: list.length,
              ids: list.map((e) => e && e.options && e.options.id).filter(Boolean),
              mine: list.some((e) => e && e.options && e.options.id === PANEL_ID),
            }
          } catch (e) {
            __probe[tag].panellistError = String((e && e.message) || e)
          }
          try {
            __probe[tag].hasSpec = !!ctx.slots.spec('sidebar.panellist')
            const mains = ctx.slots.entries('main')
            __probe[tag].main = {
              total: mains.length,
              keys: mains.map((e) => e && e.options && e.options.key).filter(Boolean),
              mine: mains.some((e) => e && e.options && e.options.key === PANEL_ID),
            }
          } catch (e) {
            __probe[tag].mainError = String((e && e.message) || e)
          }
        }
        const __send = (tag) => {
          try {
            __sample(tag)
            fetch('/plugins/getnote/report', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify(__probe),
            }).catch(() => {})
          } catch { /* 上报失败不能影响插件 */ }
        }
        __send('atApply')
        // 平台声明槽树通常在首帧之后；1.5s 后再采一次，覆盖「晚声明」的情况。
        try { setTimeout(() => __send('at1500ms'), 1500) } catch { /* no timer */ }
      },
    }
  },
})







