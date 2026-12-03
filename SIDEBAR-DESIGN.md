# SIDEBAR-DESIGN · 侧边栏面板的统一设计规范

> **这份文档管什么**：`C:\dsh\dw-plugin` 下所有**带侧边栏面板**的插件（现在有 `dsh-getbrain`、`dsh-larkcli`、`dsh-gitok`、`dsh-synchub`）的界面设计规则。
> **写给谁**：要给面板加页面、改布局、改文案的人（包括我自己下次）。
> **什么时候读**：动手改面板 UI **之前**。改完用第 7 节的清单自查。
>
> 与其它文档的分工：
>
> | 文档 | 回答 | 读者 |
> |---|---|---|
> | 本文件 | 界面**长什么样、为什么这么长** | 改 UI 的人 |
> | [BOOTSTRAP.md](BOOTSTRAP.md) | 怎么装、怎么验、怎么排错 | 部署的人 |
> | [ARCHITECTURE.md](ARCHITECTURE.md) | 平台有哪些可扩展点 | 选技术路线的人 |
> | 各插件 `ADR.md` | 这个插件为什么这么决策 | 维护该插件的人 |
> | 各插件 `README.md` | 这个插件怎么用 | 用户 |

---

## 0. 一句话结论

**侧边栏是一块 400px 宽的窄栏，不是网页：只放 3–4 个入口，每个入口内部用分段控件切视图，纵深只走「一栏一屏」，所有危险操作就地二次确认。**

这条规则不是审美偏好，是从三件事推出来的：
1. 平台给中栏的**最小保底宽度只有 400px**（源码 `columns.ts` 的 `CENTER_MIN = 400`）；
2. 三套主流设计系统都认为**约 640px 以下不该并排多栏**（Windows/Fluent/M3 三个独立来源给出同一量级）；
3. 平台自己给面板**不留任何 padding、不给滚动条**，全靠插件自己撑——写错就是内容贴边撑破布局。

---

## 1. 平台硬约束（源码级，不可协商）

这一节是事实，不是建议。全部来自 `resources/app.asar` 实测（探测方法与路径见附录 A）。

### 1.1 「侧边栏面板」的真实结构

一个最容易搞错的点，先说清楚：

```
左侧导航栏            中栏 main              右侧栏
┌──────────┐   ┌───────────────────────┐   ┌────────┐
│ ▢ 图标   │   │                       │   │        │
│ ▢ 图标 ←─┼───┤  你的面板整页          │   │ 右栏   │
│ ▢ 图标   │   │  （不是一个小卡片）     │   │        │
└──────────┘   └───────────────────────┘   └────────┘
 264–420px           ≥400px
```

- `sidebar.panellist` 注册的是**左侧一个图标按钮**，不是面板本体。
- 面板本体注册在 `main`（keyed slot），占**整个中栏**。
- **`sidebar.panellist` 的 `id` 与 `main` 的 `key` 必须是同一个字面量**，写错不报错，只表现为「点图标白屏」。

| 事实 | 值 | 出处 |
|---|---|---|
| 中栏最小宽度 | **400px**（`CENTER_MIN`） | `dsh-client-ui-layout/src/client/columns.ts:11` |
| 左栏宽度 | 264 / **280**（默认）/ 420，可拖拽；收起 56px 轨道 | 同上 `:12-16` |
| `--dsh-sidebar-width` | **全 asar 无定义**，只在右栏被赋值。**不要用** | `SidebarRight.tsx:343` |
| 面板自带 padding | **无** | `AppFrame.module.css:68-77` |
| 面板自带滚动 | **无** | 同上 |
| macOS 顶栏净空 | `--dsh-frame-top-clearance` = **48px** | `AppFrame.module.css:102` |
| Windows 标题栏高度 | `--dsh-windows-titlebar-height` = **40px**（preload 写入） | `lib/preload-app.cjs` |
| 切换面板 | **组件卸载重挂**，`useState` 全丢 | `scoped-slots.tsx:378` |
| root store | 跨面板切换**存活**，注册 dispose 才释放 | `registry.ts:605` |

**推论（必须照做）**：面板根节点自己写

```js
root: {
  display: 'flex', flexDirection: 'column',
  height: '100%', minHeight: 0, boxSizing: 'border-box',
  padding: '18px 20px 0',
  paddingTop: 'calc(18px + var(--dsh-frame-top-clearance, 0px))',  // macOS 不被红绿灯压住
}
body: { flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: 20 }
```

> **现存偏差（`dsh-getbrain` v2.20.0 实测）**：`panelStyles()` 里有正确的 `overflow: 'auto'` 与 `padding`，但**没有处理 `--dsh-frame-top-clearance`**（全文件命中数 0）。macOS 上会被流量灯压住顶部。这条列为本规范落地时的必修项。

### 1.2 状态必须放 store，不能放组件 state

切换页签等于卸载组件。**任何「刷新后还想留着」或「切走再回来还想要」的状态，必须放进注册时声明的 root `store`**；要跨重启再给 `defineStore` 加 `persist`。

- 反例：把「当前展开的课程」放在 `main` 组件的 `useState` 里 → 切到别的页签再回来，全折叠，用户要找半天。
- 订阅/定时器必须在 `useEffect` 里清理，否则每切一次泄漏一份。

### 1.3 颜色 token：只用 `--dsw-*`，且不要靠 fallback 兜错

实测统计（asar 全量扫描 16 034 个文本文件）：`--dsw-*` **475** 个，`--dsh-*` **175** 个但**只有 56 个真有定义**，其中仅 10 个是颜色，其余 119 个「被引用却从未定义」。

| 用途 | 用这些（均已确认存在） |
|---|---|
| 文字 | `--dsw-alias-label-primary` / `-secondary` / `-tertiary` / `-caption` / `-dimmed` |
| 边框 | `--dsw-alias-border-l1`（.04）/ `-l2`（.10）/ `-l3`（.12）/ `-l4`（.16） |
| 底色 | `--dsw-alias-bg-base` / `-bg-layer-1` / `-2` / `-3` |
| 交互 | `--dsw-alias-interactive-bg-hover` / `-active` |
| 状态 | `--dsw-alias-state-success-primary` / `-error-primary` / `-warn-primary` / `-business-primary` |
| 圆角 | `--dsw-radius-xs`(4) `-sm`(8) `-md`(12) `-lg`(16) `-xl`(20) `-panel`(28) |
| 焦点 | `--dsw-focus-ring-width` / `--dsw-focus-ring-color` |

**两个已踩过的坑，写进铁律：**

1. **绝对不要给颜色变量加自造 fallback**。`var(--dsh-bg-elevated, #fff)` 里那个名字根本不存在 → 深色主题下静默变白底白字，按钮整个看不见。**只有确认名字在 asar 里有定义才用**。
2. **`--dsw-alias-brand-primary` 是黑白（前景色），不是品牌蓝**（浅色 `neutral-bluish-1000`，深色 `neutral-bluish-50`）。想要品牌蓝用 `--dsw-alias-state-business-primary`。

### 1.4 现成组件：横向分段页签用 `SegmentedTabs`

平台自己没有通用 `Tabs` 组件，**推荐直接用 `@deepseek-ai/dsh-client-ui-primitives` 的 `SegmentedTabs`**（平台 Plugins 页就用它）。照抄 `PluginManagerPage.tsx:1732-1760` 的写法，含 `useId()` + `role="tabpanel"` + `aria-labelledby`，无障碍一次到位。

- 需要「左侧纵向二级导航」时，照抄设置页范式（`SettingsRoot.tsx:79`），窄屏自动转横向。
- **不要在 `main` 里套 dockkit**（那是右栏的东西，有自己的持久化与 split 语义）。

---

## 2. 信息架构：3–4 个入口，深度 ≤ 2

### 2.1 为什么是 4，不是 7

各家给出的上限实测如下（**注意它们互相矛盾，我们取最严格的那个**）：

| 来源 | 上限 |
|---|---|
| Material 3 tabs（guidelines） | **避免超过 4 个**（「At five or more tabs, the container becomes cramped」） |
| Windows NavigationView（Top 模式） | ≤ 5 |
| Apple tab bar | ≤ 5 |
| Apple tab view（macOS） | ≤ 6 |
| Material 3 tabs（overview） | 不限（可横向滚动）← **与同组件 guidelines 自相矛盾** |

**没有任何一家给「7 个横向页签」背书**——7 同时超过 M3 的 4、Apple tab bar 的 5、Windows Top 的 5。

同时 NN/g 明确点名「7±2」被滥用：**限制菜单项到 7 个并不能带来可用性收益**，关键在「分组是否有意义」。所以我们的数字不是从「7±2」来的，而是从**容器会不会溢出**来的——400px 宽塞 7 个中文标签必然溢出，而**溢出菜单恰恰是窄布局下的可用性杀手**（Fluent：「Tablists are less effective in smaller layouts that push several tabs into an overflow menu」）。

> **规则 2.1：一级入口 ≤ 4 个。超过 4 个时，先问「能不能用分段控件收进同一页」，答案是不能才考虑加入口。**

### 2.2 纵深：一个面板内不做第三层导航

- Apple HIG：「**show no more than two levels of hierarchy in a sidebar**」。
- Fluent 2 Nav：「**Nav only supports one level of nesting**」，更深请改用 Tree。
- NN/g：超过两层「users often get lost when moving between the levels」。

**在 400px 里，正确形态是「一栏一屏」（stacked）**：Windows 的 list/details 规范明确 **320–640 epx → Stacked，一次只显示一个 pane**；641 epx 以上才 side-by-side。Apple 也警告紧凑环境里并排多栏会 wrapping/truncating。

> **规则 2.2：面板内需要「列表 → 详情」时，做成同屏替换（进详情有显式返回），不要左右分栏。返回后必须高亮刚才那一项。**

### 2.3 同对象的多个视图 → 分段控件，不是并列页签

这是本项目最需要的一条，因为用户的原话就是「按课程整理和规整笔记是重复的功能吧」。

- Apple HIG：分段控件用于「closely related choices that affect an object, state, or view」，例子恰好是 **inspector 面板**；「For switching between completely separate sections of an app, use a tab bar instead」。
- M3：segmented button「help people select options, **switch views**, or sort elements」，**适用于 2–5 项**。

判据（NN/g 原话）：**「If you don't find distinct groupings, tabs are likely the wrong interface control. In such a case a single-page layout with subheadings would be more appropriate.」** 另一个信号是标签长度：**页签标签应 1–2 个词，需要长标签说明选项太复杂，不适合用页签。**

> **规则 2.3：如果两个页面的标签都是 4 个汉字以上、且它们展示的是同一批对象的不同切法，它们就不是两个页面，是一个页面的两段。合并，用分段控件。**

### 2.4 必须有一个默认落地页

用户「不知道从哪开始」的解法**不是加引导页**，而是固定一个入口并默认选中它（Things 的 Inbox、Readwise 的 Home 都是这么做的）。NN/g 也要求「high-use content is first in the list and selected by default」。

> **规则 2.4：第一个入口 = 使用频次最高的那个，且是默认选中态。不要默认打开「执行日志」这种事后页面。**

---

## 3. 布局与间距

| 项 | 值 | 理由 |
|---|---|---|
| 面板根 padding | `18px 20px 0` | 与平台 Plugins 页的 `clamp(24px,4vw,48px)` 相比更紧，因为 400px 宽经不起 48px |
| 顶部净空 | `calc(18px + var(--dsh-frame-top-clearance, 0px))` | macOS 红绿灯 |
| 区块间距 | 12–16px | 再大就变成「一直滚」 |
| 卡片圆角 | 10px（用 `--dsw-radius-sm` 8 或 `-md` 12 亦可） | 与平台一致 |
| 树行高 | 28–32px | Carbon 的行高档位 24/32/40/48/64，窄栏取 28–32 |
| 树缩进 | 每层 +14px | 400px 内最多容 4 层缩进，与「深度 ≤ 2」呼应 |
| 正文滚动 | 只有外层 `body` 滚，内部区块不各自滚 | 嵌套滚动条在窄栏里极难用 |

**操作栏位置：贴内容区顶部、选中后出现、右侧有取消。**

- Carbon 的批量操作栏规范：**选中后出现在表格顶部**、**右侧取消按钮或取消全选退出**、**批量模式激活时行内单条操作要禁用**、工具栏操作 ≤5 个。
- Apple 警告：**不要把关键操作放侧边栏底部**（「People often relocate a window in a way that hides its bottom edge」）；Fluent 也说不推荐 nav footer。

> **规则 3.1：批量操作栏不做底部常驻条。放在被操作列表的上方，选中即出现，未选中时不存在。**

---

## 4. 四态必须都画

每个数据区块**必须**实现四态，且文案要回答「我要不要管」：

| 态 | 要求 | 常见错误 |
|---|---|---|
| **初始/空闲** | 说明这里会有什么、点哪里开始 | 一片空白，用户以为坏了 |
| **加载中** | 说清在等什么、大概多久（「扫 4000+ 个文件头，约 1–3 秒」） | 只放一个转圈 |
| **空** | 区分「真没有」和「没匹配」 | 两者都写「暂无数据」 |
| **失败** | **给出下一步动作**，不是只显示错误码 | 「读取失败：EACCES」 |

**文案规则**：写「可选/必做 + 怎么配」，不写「我查到了什么」。
- ❌ `unknown: 未配置 heartbeatUrl 或本次未跑`
- ✅ `未配置心跳地址（可选）：不配也能用，只是拿不到端到端验证。在设置里填一个仓库地址即可。`

> **规则 4.1：错误提示必须包含「下一步做什么」。只有错误码的提示等于没写。**
> **规则 4.2：新增检查项要能安全降级（`help && ...`），否则新项会让整张表崩掉。**

---

## 5. 危险操作：三闸门，禁止「一键直达」

所有**会改线上数据**的操作，界面必须体现：

1. **能预览**：先看到「将发生什么」（干跑）。
2. **要复述**：确认按钮的文字写清后果，不是「确定」。
3. **可撤销**：写完给出撤销记录位置，并能一键回退。

- 反例：一个写着「合并」的按钮，点一下直接写线上 → 用户不知道并成了什么、旧笔记去哪了。
- 正例：第一次点 = 干跑并显示「将把 21 条并成 1 篇，旧笔记不删」；第二次点 = 「确认合并（会得到新的 note_id）」。

**已被否决的方案**：*用浏览器原生 `confirm()` 做确认* —— 它无法承载「N 条 → 1 篇」这种需要看到数字的信息，也挡不住误触（实测用户会条件反射点确定）。

> **规则 5.1：危险按钮的文案必须包含后果数字。写「确认合并 21 条」，不写「确认」。**
> **规则 5.2：批量操作前必须能看到「影响面合计」（多少条、涉及多少分组），不能只看单条。**

### 5.1 批量能力必须撞真实数据的最大值（血泪）

**真实案例**：`gn.py:4233` 的 `cmd_merge` 有 `if len(ids) > 50` 的自设上限（注释写的是「一次拼出十多万字的笔记没法读」）。**这是本插件自己的保护，不是平台限制——别把它当平台事实引用。** 而实测数据里单本电子书的划线数是：

| 来源名 | 划线数 |
|---|---|
| 云端革命：新技术融合引爆未来经济繁荣 | **130** |
| 得到品控手册7.0 | **120** |
| 哈佛商业评论（2023年02期） | **108** |
| 故事力 | 91 |
| 自驱型成长 | 90 |

也就是说：**在界面上给一个「合并这本书」的按钮，对最大的 6 本书必然失败**。而按「讲」分组时（`course_article` 最大 31 条）反而全部安全。

正确做法（按优先级）：
1. **分块**：自动切成 ≤50 条一批，并告诉用户「分 3 批执行」；
2. **降级提示**：按钮置灰 + 写明「这本书 130 条，超过单次 50 条上限」；
3. 绝不允许「点了才报错」。

> **规则 5.3：任何批量入口上线前，必须拿真实数据的最大值去撞上限。撞不过就得先解决，不能留给用户。**
> **规则 5.4：区分「平台限制」与「我们自设的保护」。前者不可协商，后者可以按场景放宽——但两者都不能靠猜，要拿出源码或实测。**

---

## 6. 已归档案例：getbrain 的「按课程整理 / 归整笔记 / 批量归类」

这一节是规范的第一个实际应用，也是**判定「两个页面是否重复」的标准流程**。

### 6.1 判定流程（可复用）

1. **量覆盖范围**：两个页面各自能显示多少对象？重叠多少？
2. **量分组键**：它们按什么分组？分组语义是否相同？
3. **量用户动作**：在两个页面上分别能做什么？是否同一个动作？
4. 三条都指向「同一批对象、不同切法」→ 合并；否则保留。

### 6.2 实测数据（2026-12-03，镜像 4417 篇）

| | 按课程整理 | 归整笔记 | 批量归类 |
|---|---|---|---|
| 覆盖 | 4052 篇（有「来源」） | 4417 篇（全部） | 2147 篇（未归库） |
| 分组键 | 「来源」+「原始链接 id」 | 知识库 → 来源 → 《书》→ 标题 | 作者/训练营/大课程规则 |
| 层级 | 课程 → 书 → 讲 | 库 → 系列 → 书 → 讲（4 层） | 平铺组 |
| 主操作 | 合并一讲 | 勾选 → 预览/移动/合并 | 生成归库计划 |
| 是否写线上 | 写（合并） | 只读+挑选 | 只读（造计划） |

**关键发现：**

- 「按课程整理」与「归整笔记」的叶子层**几乎完全重合**。实测同一课程内「(课程, 标题) → 链接」与「链接 → 标题」两向映射的冲突数都是 **0**，说明**标题分组与链接分组在这批数据上等价**。它们不是两个功能，是**同一棵树的两个切法**。
- 「归整笔记」的顶层是「知识库」，其中 **111 个是得到电子书自动生成的书架**，真知识库只有 11 个。用户看到「123 个节点」会以为自己有 123 个知识库。
- 「批量归类」作用面是**未归库的 2147 篇**，这与前两者的作用面（按讲合并）**完全不重叠**——它解决的是「东西在哪」，前两者解决的是「碎片要不要合」。

### 6.3 结论

> **「按课程整理」与「归整笔记」重复，合并成一个入口；「批量归类」不重复，但属于同一件事（整理），收进同一个入口的第二段。**

理由：
- 两者标签都是 4 个汉字以上、展示同一批对象的不同切法 → 命中规范 §2.3 的合并判据（NN/g：tabs are likely the wrong interface control）。
- 合并后一级入口从 7 个降到 **4 个**，正好落在 §2.1 的上限内。

**已否决的替代方案**：
- *保留两个页面，改名区分*（如「按课程」/「按知识库」）——用户已经明确说看不出区别，改名解决不了分组不互斥的问题。
- *删掉其中一个*——「归整笔记」的勾选+批量移动能力是「按课程整理」没有的，删了会丢功能。
- *把「批量归类」也并进同一段*——它的输入是「未归库的笔记」，与「按讲合并」的输入不相交，并进去会让一段里有两套筛选前提。

### 6.4 目标形态

```
侧边栏图标（1 个）
└─ 中栏：Mgetbrain
   ├─ 分段控件（4 个一级入口）
   │  ① 整理笔记  ← 默认落地页
   │  │   └─ 内部再分段（2 段）
   │  │        · 按课程合并（原「按课程整理」：课程→书→讲，每讲一个合并按钮）
   │  │        · 按知识库整理（原「归整笔记」：库→系列→书→讲，勾选批量）
   │  ② 批量归类  ← 原「批量归类」独立保留
   │  ③ 执行 / 回退
   │  ④ 现状与日志 ← 原「笔记现状」+「执行日志」合并
   │      └─ 内部再分段 · 现状 / 日志
   └─（原「AI 帮我想」收进 ① 的第三段，不占一级入口）
```

**为什么「笔记现状」和「执行日志」也合并**：它们是**同一类东西**（只读的状态与审计，都不写线上），且都不需要频繁切换。合并后仍是两段，用户随时能到。

---

## 7. 落地检查清单（改完面板必过）

复制到 PR/提交说明里逐条打勾：

**结构**
- [ ] 一级入口 ≤ 4 个，第一个是默认落地页
- [ ] 面板内纵深 ≤ 2 层；「列表→详情」是同屏替换不是并排
- [ ] 同对象的多个视图用 `SegmentedTabs`，没有 >5 段的横向页签
- [ ] `sidebar.panellist` 的 `id` 与 `main` 的 `key` 字面相等

**样式**
- [ ] 根节点有 `height:'100%'` + `minHeight:0` + 自带 `padding`
- [ ] `paddingTop` 含 `var(--dsh-frame-top-clearance, 0px)`
- [ ] 滚动条是页面自己的（`body` 上 `overflowY:'auto'` + `minHeight:0`）
- [ ] 颜色全部来自 `--dsw-*`，**没有任何自造 fallback**
- [ ] 没有用 `var(--dsh-sidebar-width)`

**交互**
- [ ] 每个数据区块四态齐全（空闲/加载/空/失败）
- [ ] 失败态写了「下一步做什么」
- [ ] 危险按钮文案含后果数字（「确认合并 21 条」而非「确认」）
- [ ] 批量前能看到影响面合计
- [ ] 批量上限已用真实数据最大值验证过
- [ ] 跨页签要留的状态在 root store 里，不在 `useState`
- [ ] 订阅/定时器有 cleanup

**文案**
- [ ] 每句都在回答「我要不要管」，不是在陈述「我查到了什么」
- [ ] 「真没有」与「没匹配」用不同文案

---

## 8. 附录 A：平台事实的核对方法

本文所有平台结论都可复现。`read` 工具**打不开 asar**，用 Electron 的 Node 模式：

```powershell
$env:ELECTRON_RUN_AS_NODE=1
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\DeepSeek Harness.exe" probe.cjs
```

`probe.cjs` 里 `fs.readFileSync(asar + '/dsh/node_modules/...')` 可直接读。**用完立刻删**（历史教训：一次性脚本被误提交进 Git）。

常用取证路径：

| 想确认 | 去读 |
|---|---|
| 中栏/左栏宽度 | `@deepseek-ai/dsh-client-ui-layout/src/client/columns.ts` |
| 面板容器样式 | `.../dsh-client-ui-layout/src/client/AppFrame.module.css` |
| slot 契约 | `.../dsh-client-ui-sidebar/src/client/contract/slots.ts` |
| 平台自己的分段页签 | `.../dsh-client-ui-plugin-manager/src/client/PluginManagerPage.tsx` |
| 颜色 token 全表 | `.../dsh-client-ui-theme/src/styles/design-platform.css` |

**核对旧结论的提醒**：本次实测推翻了仓库里一条旧记录——`--dsh-sidebar-width` 曾被当作左栏宽度变量，实际它**全 asar 无定义**，只在右栏被赋值。凡引用旧记录前，先重跑一次取证。

---

## 9. 一页速查（写代码时贴在手边）

```text
入口数         ≤ 4，第一个是默认落地页
纵深           ≤ 2 层；详细内容用「一栏一屏」替换，不并排
视图变体       2–5 个 → SegmentedTabs；↑超过就说明该拆入口了
操作栏         贴内容顶部、选中后出现、右侧可取消；不放底部
四态           空闲 / 加载 / 空 / 失败（失败必须给下一步）
危险操作       干跑 → 确认（写清数字） → 可撤销
批量           上线前用真实最大值撞上限（合并本插件自设 50 条）
颜色           只用 --dsw-alias-*，不加自造 fallback
             brand-primary 是黑白，不是蓝
根样式         height:100% + minHeight:0 + 自带 padding + 自带 overflowY
             paddingTop 要加 var(--dsh-frame-top-clearance, 0px)
状态           跨页签要留的放 root store，不放 useState
组件           require('@deepseek-ai/dsh-client-ui-primitives').SegmentedTabs
不要用         var(--dsh-sidebar-width)（全 asar 无定义）
             window.confirm（承载不了数字）
```
