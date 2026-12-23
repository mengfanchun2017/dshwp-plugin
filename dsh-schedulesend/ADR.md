# dsh-schedulesend · 为什么这样设计

> 本文回答**为什么**：结论 → 理由 → 反面代价 → 已否决方案。操作看 [README.md](README.md)，安装验证看 [BOOTSTRAP.md](BOOTSTRAP.md)。版本 0.1.0 / 2026-12-23 / DSH 0.3.0-rc.4 / desktop。

| 文档 | 回答什么 | 什么时候看 |
|---|---|---|
| [README.md](README.md) | 功能、界面、行为约定 | 使用前 |
| [BOOTSTRAP.md](BOOTSTRAP.md) | 安装、验证、排错 | 换机器、升级、出问题时 |
| ADR.md（本文件） | 关键决策、代价、被否决的方案 | 改代码前 |

## ADR-001：以 SessionInputShell.submit 包装作为「选中后发送」的拦截点

**结论**：`conversation.input.right` 只放控件和状态；真正拦截发生在已挂载的 Session shell：当该会话 `armed` 为真时，用一层包装替换 `shell.submit(mode, source)`。普通 Enter、发送按钮（点击）、`inputActions.submit()` 最终都汇聚到这个实例方法，因此只改这一处就能覆盖所有发送入口。

**理由（DSH 0.3.0-rc.4 源码证据）**：
- `dsh-client-ui-conversation/src/client/skeleton/InputBar.tsx`：发送按钮 `onClick` → `keyboard.submit(primarySubmitMode, 'click')`，Enter 同样走 `keyboard.submit`；
- `src/client/input/facade.ts`：`inputActions.submit: () => { this.submit('queue') }`，仍是同一个实例方法；
- `src/client/service.ts` / `input/hub.ts`：`ctx.conversation.input` 是公开 Service 面，`shell(id)` 返回 resident `SessionInputShell`；没有单独暴露给插件的「发送前」钩子（没有 hook/event 可在提交前改写）。

**反面代价**：
- `shell.submit` 不是带兼容承诺的公共 API，DSH 升级可能改签名/隐藏 `shell()`；升级后先跑 `test/client-smoke.mjs`；坏了就沿 `InputHub`/`SessionInputShell` 新 API 调整 `patchSession`，或改用正式 composer 扩展点；
- 依赖已挂载的输入框（工具行只在会话已挂载时出现），无法给「没有任何 Session 的纯空白首页」提前排期；实际上没会话也没有可送达目标；
- 行为必须小心不吞原生功能：未选中时完全 `original.apply`；空草稿+无附件放行；附件/引用/引文/命令**显式阻止**而不是悄悄当纯文本发。

**已否决的替代方案**：
- 替换 `conversation.composer.bar` 整个输入条：会复制/接管原生输入、附件、快捷键、IME，升级和组合冲突代价远大于一个包装；
- 只改发送按钮或监听 DOM：覆盖不到 Enter 和 `inputActions.submit()`，且脆弱；
- 客户端仅靠 `setTimeout` 后调用 `conversation.send`：页面刷新/关会话即丢；也会让原生 `sending` 状态显示错误。

## ADR-002：宿主持久队列 + 到点走 `sessionController.prompt`，复刻普通用户消息

**结论**：浏览器只把 `{sessionId,text,dueAt,timeZone}` 交给宿主同源接口，立即返回；宿主把任务写到 `data-schedulesend/queue.json`、设单个最早到期定时器，到点调用 `ctx.sessionController.prompt({requestId: 'schedulesend-'+job.id, sessionId, mode:'queue', content:[{type:'text',text}], clientTimeZone})`。不直接调用正式 Schedule UI，也不把指令包成 `[SCHEDULE REMINDER]`。

**理由**：
- 到点前 Session 日志没有这条用户消息、没有 Assistant 回复，满足「不进行任何处理」；
- 到点时 `mode:'queue'` 是普通消息的排队语义，消息来源 `user`，文本保持原文（只 trim 首尾），不经过模型改写；`sessionController.prompt` 会自动恢复冷会话，效果与用户此刻发送一致；
- `requestId` 固定在任务 id 上，SessionController 的接收回执会在重试/崩溃补发时去重；宿主持久队列使刷新、切会话、重启不丢消息（宿主不在时重启后补发过期的一次性消息）；
- 本地 `/api/dsh-schedulesend/*` 只走 `webServer` 同源认证（未带凭据直接 `curl` 为 401），额外守卫拒绝 cross-site、异源 Origin 和非 JSON 写请求。

**反面代价**：
- 插件自己拥有定时器、JSON 持久化与重试逻辑，坏文件/磁盘满要自己处理；`queue.json` 只是本机文件，**不跨机同步**，不随 synchub 走；
- 必须宿主在运行才到点入队；DSH 在整个到期期间完全关闭则只能下次启动补发；
- 到点时若会话忙，会按 DSH 原生队列等当前轮结束再处理（入队准时，模型消费不保证准时，也不该由插件绕过）；
- prompt 失败只能有限重试（3 次，5s/10s 退避），永久失败留在列表里让用户可见/移除；重试期间摘要仍是等待发送；
- 只支持纯文本块；附件、引用/引文需要另一套 wire 结构或上传解析，v0.1 不做，并在 UI 明确拦住。

**已否决的替代方案**：
- 用正式 `ctx.schedule.create(timing:at, target:session)`：会走 `renderReminderFraming`，交付给模型的是 `[SCHEDULE REMINDER]` + JSON 字段而不是用户原文；而且 Remote 路径不带 actorSessionId 会在创建时向目标会话 `inject` `[SCHEDULE CHANGE]` 通知，形成「到点前就有一条上下文」；与「原文到点再发送、不做别的」不符；
- 到点用 `conversation.send(text)` 只从浏览器发：页面关闭就停；不支持宿主重启补发；
- 延迟任务存仓库/插件目录：弄脏 Git、跨机误同步，也违背 `C:\dsh\data-*` 本地数据约定；
- 立即把消息发出去再让模型等待：会产生「已发送」痕迹和状态，违反需求。

## ADR-003：输入框工具栏中性触发 + 仅相关时出现的一行 dock 摘要

**结论**：工具栏 `conversation.input.right` 添加 order 6 的小按钮：未选中是透明弱色的时钟+「定时」；选中是品牌色时间药丸 + 独立 ×；整个选择面板 portal 到 document.body，`position:fixed` 按锚点手动计算、靠上/靠下自动翻转、最大高度受视口限制。输入框下方 `conversation.composer.dock` 只在 `armed || jobs.length>0 || error` 时渲染一行 `inline-flex` 摘要（启用行显示当前草稿预览；已排期显示时间/摘要/数量；失败错误色可关）。空闲状态不占任何 DOM。

**理由**：
- 用户要求「选中与否、选中时间、信息要清晰但不要太碍眼、不要影响正常输入输出」；常驻 banner、改变发送按钮图形/原生 Tooltip 会抢输入；一个中性文字按钮+仅在需要时出现的一行弱色摘要兼顾状态可见和不打扰；
- 入口、状态、详情分三层：工具栏=开关/时间，dock 一行=当前影响，点面板=换时间/逐条取消，不把管理列表常驻；
- 样式只用 `--dsw-alias-*` 语义色（brand/border/label/bg/error）+ `color-mix`，深/浅色主题由宿主 token 负责，不写死浅色。

**反面代价**：
- 选中后在 dock 多占一行（约 24px 高），有排期时也有一行摘要；这是为了让用户知道当前消息会不会被延后，属于有意提示；
- 面板用 `position:fixed` 手动算，窗口 resize/scroll 时依赖监听重算；在极端窄屏会收窄到可用宽度并内部滚动，而不是弹全屏 sheet；
- 状态用 2s 轮询而不是推送：到点后摘要最多滞后约 2 秒消失（实际入队不依赖轮询），切后台不主动推 SSE；多标签页/多窗口会各自轮询但共享宿主队列；
- 发送成功自动关闭定时开关：连续排同一时间的多条消息要每次再点一次，但避免下一条被意外定时；这一取舍偏向防误操作。

**已否决的替代方案**：
- 常驻一大块「你有 N 条排期」仪表盘：碍眼、挤压输出；
- 把发送按钮变成「定时发送」再弹确认：改动原生发送按钮、影响正常路径，用户明确要求别影响正常输入输出；
- 把按钮做成图标-only：仅一个时钟图标在空态太隐晦，用户要求选中与否清晰；
- 面板不 portal、`absolute` 留在 composer 内：会被 dock 合成层裁剪，源码注释已明确要求 fixed 浮层 portal。

## ADR-004：数据默认在仓库外 `C:\dsh\data-schedulesend`

**结论**：默认数据目录由 `lib` 向上三级推导 `data-schedulesend`，可用配置 `dataDir` 覆盖；文件在插件包外，不进 Git/清单/同步。

**理由**：遵循本机自研插件的 `C:\dsh\data-<短名>` 约定；`C:\dsh\dw-plugin` 下的东西会进 Git 和 synchub，待发消息含用户可能敏感的原文，不能入库；插件目录若出现数据目录还会破坏 HMR root 「无点文件/额外目录」的约定。

**反面代价**：队列不随配置迁移，换机器/备份需单独复制；数据目录卸载时不自动删除（有意），留待用户确认后清理；`C:\dsh\data-schedulesend` 是单机无加密普通 JSON，同机可读该目录的人能看到待发文本。

**已否决的替代方案**：放 `~/.dsh` 下：会被配置/会话同步面意外带走且越出约定；放插件目录：污染仓库和热重载；只用 `localStorage`/IndexedDB：丢宿主重启补发和跨会话可靠发送。

## ADR-005：只排期纯文本，不静默降级附件/引用/命令

**结论**：选中定时后，若草稿含附件、引用胶囊、引文或 `/` 命令，阻止发送并在 dock 说明原因；不自动裁掉或转成纯文本。

**理由**：`sessionController.prompt` 这条路径只传一个 text 块；附件/引用需要上传 receipt、引用来源或序列化；静默发送会丢内容或把命令文本当普通消息送达，比阻止更糟。普通文本覆盖最常见「到点提醒自己/发一句话」场景。

**反面代价**：不能把图片、文件、引用消息定时；`/goal` 等命令不能用这个插件延后；这是 v0.1 的明确限制。用户可关掉定时走原生立即发送，或改为纯文本再试。

**已否决的替代方案**：附件也由客户端 `conversation.sendSession` 延迟到点执行：离开页面/重启即不可靠，且需复制上传兑现逻辑；把引用降级为剪贴板路径字符串：改变语义；把命令到点当成普通文本发给模型：会让用户以为命令生效实际没有。
