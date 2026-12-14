---
name: larkcli
description: "飞书/Lark 全业务域操作指南索引：文档与知识库、多维表格 Base、电子表格、幻灯片、云盘、消息与群聊、日历、视频会议与妙记、任务、审批、邮件、通讯录、OKR、考勤、实时事件、妙搭应用。命令细节不在本文件，而内嵌在 lark-cli 二进制里（25 份分域指南，随 CLI 版本自动同步）；做任何飞书任务前先加载本技能，再按本文件的路由表打开对应那一份。"
---

# 飞书：按业务域找对命令

这份技能是**索引**，不是手册。真正的命令细节内嵌在 `lark-cli` 二进制里（build 时打包，所以**跟着 CLI 版本自动同步**，不需要升级插件）。做飞书任务前先读这里，再按需打开一份分域指南——**不要一次全读**。

## 怎么打开一份指南

用本插件自带的 CLI（绝对路径见 `lark_doctor` 的 `binary` 字段）：

```
lark_call args=["skills","list"]                  # 看全部 25 份，含版本号
lark_call args=["skills","read","lark-doc"]       # 读某一份的 SKILL.md
lark_call args=["skills","read","lark-doc","references/lark-doc-fetch.md"]   # 读它引用的参考文件
lark_call args=["skills","list","lark-base"]      # 看某一份下面有哪些参考文件
```

也可以直接用 `lark_call` 透传，插件的账户/configDir 会自动带上，不用手设环境变量。

## 路由表：先判场景，再打开对应指南

| 用户要做什么 | 打开 |
|---|---|
| 读/建/改飞书文档、Wiki 文档、思维笔记 | `lark-doc` |
| 知识空间、节点层级、知识库成员 | `lark-wiki` |
| 多维表格 Base：表/字段/记录/视图/表单/仪表盘/工作流 | `lark-base` |
| 电子表格：单元格、公式、样式、图表、透视表 | `lark-sheets` |
| 幻灯片：读页面、建页、改页 | `lark-slides` |
| 文档里的画板：导出为图或原始节点、改内容 | `lark-whiteboard` |
| 云盘文件：上传下载、复制移动、权限、评论、版本 | `lark-drive` |
| 原生 Markdown 文件：查看/创建/编辑/比对远端与本地 | `lark-markdown` |
| 发消息、搜聊天记录、群管理、表情、置顶、卡片 | `lark-im` |
| 日历：查/建/改日程、参与者、忙闲、会议室 | `lark-calendar` |
| 视频会议记录、妙记、逐字稿、会中内容 | `lark-meeting` |
| 任务、子任务、清单、指派、附件 | `lark-task` |
| 审批：待办/已办/实例、搜索可发起的定义、发起 | `lark-approval` |
| 邮件：起草、发送、回复、转发、搜索、文件夹、规则 | `lark-mail` |
| 姓名/邮箱 → open_id、按 open_id 查人、搜机器人 | `lark-contact` |
| OKR：周期、目标、关键结果、对齐、进展 | `lark-okr` |
| 考勤打卡记录 | `lark-attendance` |
| 妙搭（Spark/Miaoda）应用开发与托管 | `lark-apps` |
| 实时事件订阅（消息/审批/任务/会议/妙记/画板/云盘评论） | `lark-event` |
| CLI 本体：登录、状态、登出、user/bot 身份、域权限、缺 scope | `lark-shared` |
| CLI 没封装的 OpenAPI 端点 | `lark-openapi-explorer` |
| 自定义技能（把多步流程封成技能） | `lark-skill-maker` |
| 把一段日期的会议纪要汇成报告 | `lark-workflow-meeting-summary` |
| 把日程 + 未完成任务汇成日/周报 | `lark-workflow-standup-report` |

`lark-note` 是 `lark-meeting` 的别名，只在用户或配置明确点名时才打开。

## 铁律

1. **先判场景再读参考**：指南里写了“先判断场景，再读取该场景的参考文件；不要在任务开始时一次性读取全部参考文件”。照着做——每份指南的 references 都不小。
2. **文档操作显式 `--as user`**：`docs +create` / `+update` 等用 user 身份，文档归属和权限才对。
3. **`/page/<token>` 不是云文档**：那是妙搭应用，走 `lark-apps`。
4. **按 URL 路径或 token 路由，不是按域名**：`doubao.com` 的 `/docx/`、`/wiki/` 也是飞书文档。
5. **`.base` 导入归 `lark-drive`，表格内数据操作归 `lark-sheets`，Base 归 `lark-base`**——三者别混。
6. **多账户场景要显式指定 account**：本插件支持多账户同时有效，跨账户读文档时 `account="work"` 必须写，否则会用默认账户（可能读不到）。

## 与插件工具的分工

| 场景 | 用什么 |
|---|---|
| 想知道**该调哪个命令**、参数是什么 | 本技能的路由表 → `lark_call args=["skills","read",...]` |
| 想查**某个 API 方法的参数结构** | `lark_schema method="docs.docx.batch_update"` |
| 读一份文档的内容 | `lark_read_doc url="..."`（自动识别 docx/wiki/sheets/base/slides，多账户池依次试） |
| 其余任意命令 | `lark_call args=[...]`（透传，自动带账户 configDir） |
| 缺权限、要申请 | `lark_scopes` / 面板「权限清单」 |
