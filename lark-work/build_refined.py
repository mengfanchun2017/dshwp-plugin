# -*- coding: utf-8 -*-
import os, importlib.util
BASE=r'C:\dsh\dw-plugin\lark-work'; OUT=os.path.join(BASE,'pages')
spec=importlib.util.spec_from_file_location('bs', os.path.join(BASE,'build_slides.py'))
mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
header, shape_text, card, rect, img, wrap_slide, para = mod.header, mod.shape_text, mod.card, mod.rect, mod.img, mod.wrap_slide, mod.para
BLUE, BODY, MUTED, LIGHT, BORDER, LIGHTBLUE = mod.BLUE, mod.BODY, mod.MUTED, mod.LIGHT, mod.BORDER, mod.LIGHTBLUE

# ============ P4 refined ============
s = header('运维 AI 先锋队接口人　把 AI 变成团队的生产力', 4)
s += shape_text(39.6, 94, 880.56, 14, [para('角色：需求归集 · 场景陪跑 · 培训领学 · 成果台账　｜　首批 17 名队员，覆盖一线运维、技术专业与运维管控', fs=7.8, color=MUTED, line=1.2)], fs=7.8, color=MUTED, line=1.2)
s += img(39.6, 114, 380, 380*1080/2398, 'p4_training.jpg')
s += shape_text(39.6, 288, 380, 13, [para('2026-10-26—27 ·《大模型智能体开发实战应用》集中培训：线下授课 + 实操演练（30 人）', fs=6.8, color=MUTED, line=1.2)], fs=6.8, color=MUTED, line=1.2)
s += shape_text(39.6, 306, 380, 14, [para('怎么干的：建机制、带队伍、抓场景、出成果', fs=9.8, bold=True, color=BLUE, line=1.2)], fs=9.8, bold=True, color=BLUE, line=1.2)
steps = [
    ('01 建机制', '任务清单 / 工作记录 / 工作总结 / 知识库统计 四表联动，任务全周期留痕。'),
    ('02 带队伍', '知识层 → 数据层 → 智能体层 → 综合应用，四类工具全部上机实操。'),
    ('03 抓场景', '工单、知识库、智能体等 5 个场景在跑；2 个应用关闭收口。'),
    ('04 出成果', '知识库 454 篇、累计访问 12,894 次、覆盖 405 人。'),
]
for i,(t,b) in enumerate(steps):
    y = 325 + i*38
    s += shape_text(39.6, y, 380, 36, [para([(t+'　', {'bold':True,'color':BLUE,'fs':8.6}), (b, {'fs':8.0})], fs=8.0, line=1.3)], fs=8.0, line=1.3)
stats = [
    ('454','篇','知识库页面','2026-11 口径'),
    ('12,894','次','累计访问次数','覆盖 405 人'),
    ('405','人','累计访问人数','季度环比增长'),
    ('379.6','人天','累计投入','等效传统开发 870.0 人天（×2.3）'),
    ('21','项','AI 任务','241 条工作记录 / 40 条总结 / 12 条统计'),
    ('5+2','','场景在跑 / 应用关闭','5 个场景在跑 · 2 个应用关闭收口'),
]
for i,(num,unit,lab,sub) in enumerate(stats):
    col=i%3; row=i//3
    x=434 + col*162; y=114 + row*114
    s += card(x, y, 154, 104)
    paras=[para([(num,{'fs':20,'bold':True,'color':BLUE}), (unit,{'fs':8.2,'bold':True,'color':BLUE})], fs=20, bold=True, color=BLUE, line=1.05),
           para(lab, fs=8.3, bold=True, color=BODY, line=1.2),
           para(sub, fs=6.7, color=MUTED, line=1.2)]
    s += shape_text(x+9, y+10, 136, 84, paras, fs=8.2, line=1.2, valign='middle')
s += card(434, 342, 486, 150, fill=LIGHTBLUE, border=None)
s += shape_text(446, 350, 464, 136, [
    para('群里的 102 天，也是成绩的一部分', fs=10.6, bold=True, color=BLUE, line=1.2),
    para('13 位同事主动发言 · 102 天持续推进 · 342 条群消息 · 55 张实操截图', fs=8.6, color=BODY, line=1.35),
    para('Q3 完成 2 个 AI 应用，为运维增加 0.2 个绩效点；综保单身公寓知识问答、应急培训数字员工 2 个应用关闭收口，成果可移交、可复用。', fs=8.1, color=BODY, line=1.35),
    para('方法沉淀：四层能力递进培养（知识→数据→智能体→综合应用）、四类工具上机实操、以任务台账驱动落地。', fs=8.1, color=BODY, line=1.35),
    para('把「培训」变成「上岗」：培训两天 30 人；知识库访问从 0 到 1.29 万次，覆盖 405 人。', fs=8.1, color=BODY, line=1.35),
], fs=8.2, line=1.35)
s += shape_text(39.6, 494, 880.56, 12, [para('数据来源：《2027年重点工作计划》2026年工作回顾（知识库与投入为阶段口径）。', fs=6.3, color=MUTED)], fs=6.3, color=MUTED)
open(os.path.join(OUT,'p04.xml'),'w',encoding='utf-8').write(wrap_slide(s,'pYz'))

# ============ P6 refined ============
s = header('岗位理解　把规划与架构要求落进项目', 6)
s += shape_text(39.6, 93, 880.56, 13, [para('依据：《信息管理部技术评审管理办法》（2026-11-30 施行）· 2027 年工作研讨会大纲 · 2026-12-23 AI 研讨纪要', fs=7.2, color=MUTED, line=1.2)], fs=7.2, color=MUTED, line=1.2)
left_cards = [
    ('01', '关口｜先评审后实施，一链到底', ['立项、重大变更、设备需求、实施方案、试运行、终验全链评审；评审结论只有通过 / 不通过 / 取消。', '500万元及以上、核心及重要自研项目：评审组长由主管部领导或其指定的技术办高级经理级领导担任；500万元以上评委 4—6 人，以下不少于 3 人。', '领域评审前置：领域评审未通过不得提请技术办评审；技术办对领域评审有审查权、可要求补充或退回。']),
    ('02', '标准｜把一次判断沉淀为可复用的尺子', ['结论三种：通过 / 不通过 / 取消；以《技术评审作业指导书》与相关技术标准为尺子。', '《项目评审材料清单》是上会必附；作业指导书按评审类型分章、要点以★/○分级。', '技术办负责技术标准、架构要求、评审要点的解释与更新——把一次判断沉淀为可复用的尺子。']),
    ('03', '闭环｜整改、重评、抽查形成回路', ['整改原则上 5 个工作日内完成并复核；重大变更重评；年度抽查以重大偏离为线索，可责令整改或停工。', '退回要给理由、结论要可追溯；每条意见建台账（责任人 / 验证方式 / 不整改的后果）。', '第一年目标：不是加流程，而是让依据先写下来、让标准留下来。']),
]
ys=[108, 240, 372]; hs=[124, 124, 120]
for (num,title,body_paras),y,h in zip(left_cards,ys,hs):
    s += card(39.6, y, 424, h)
    s += shape_text(50, y+7, 400, 18, [para([(num+'　',{'fs':11,'bold':True,'color':BLUE}), (title,{'fs':10.4,'bold':True,'color':BLUE})], fs=10.4, bold=True, color=BLUE, line=1.2)], fs=10.4, bold=True, color=BLUE, line=1.2)
    s += shape_text(50, y+27, 404, h-32, [para(b, fs=8.1, color=BODY, line=1.36) for b in body_paras], fs=8.1, line=1.36)

s += shape_text(479, 108, 434, 16, [para('2027 三个落点：衔接 · 准入 · 持续', fs=10.6, bold=True, color=BLUE, line=1.2)], fs=10.6, bold=True, color=BLUE, line=1.2)
right_cards = [
    ('衔接｜一季度完成在建项目需求与能力供给梳理', ['技术办协调规划与架构要求；项目负责人对项目效果负责，公共团队对承诺提供的能力负责。', '一季度完成在建项目需求与能力供给梳理；需求预审清单加一列「可复用公共能力与资产」，把重复建设挡在评审前。', '验证：一季度末在建项目需求 100% 标出复用项；重复建设项书面提出。']),
    ('准入｜AI 应用与资产统一登记、分类分级', ['1,029 个 AI 场景需要收敛；妙搭应用、智能体、模型、工具统一登记和关联管理。', '按业务影响、数据敏感程度、执行权限分类分级；接入生产核实条件、发布前过安全测评，上线审核「三件合一」（测评结论 + 整改复查记录 + 上线审核表）。', '验证：上会项目 100% 有登记号与分级结论；退回件 100% 有书面理由。']),
    ('持续｜架构遵从性检查 + 运营评价与退出', ['架构指导与遵从性检查嵌入需求、方案、建设、运行全过程；把 2027 目标架构的必须项 / 禁止项做成检查表，挂进方案评审模板。', '平台、模型、知识、工具与智能体定期复核：继续投入 / 优化 / 合并 / 退出；退出按停用—合并—清退三档给建议。', '算力与 Token 运营——12月23日 AI 研讨会本人领回待办；以单位成本与利用率作分配依据。']),
]
ys2=[126, 248, 372]; hs2=[116, 118, 120]
for (title,body_paras),y,h in zip(right_cards,ys2,hs2):
    s += card(479, y, 441.5, h)
    s += shape_text(490, y+7, 420, 16, [para(title, fs=9.8, bold=True, color=BLUE, line=1.2)], fs=9.8, bold=True, color=BLUE, line=1.2)
    s += shape_text(490, y+26, 420, h-30, [para(b, fs=7.9, color=BODY, line=1.34) for b in body_paras], fs=7.9, line=1.34)
open(os.path.join(OUT,'p06.xml'),'w',encoding='utf-8').write(wrap_slide(s))

# ============ P7 refined ============
s = header('本人匹配　从「能干活」到「能签字」', 7)
s += shape_text(39.6, 93, 880.56, 13, [para('盖洛普 CliftonStrengths 前五（2020-07）＋ 23 年信息技术条线实战 ＋ 评审两侧的经历', fs=7.4, color=MUTED, line=1.2)], fs=7.4, color=MUTED, line=1.2)
s += shape_text(39.6, 108, 405, 16, [para('盖洛普前五 → 岗位用法', fs=10.6, bold=True, color=BLUE, line=1.2)], fs=10.6, bold=True, color=BLUE, line=1.2)
gallup = [
    ('01','学习','战略思维','快速吃透办法、作业指导书与各领域框架；标准随技术演进持续更新。'),
    ('02','分析','战略思维','以事实、数据、条款为依据；评审先问「依据是什么、边界在哪里」。'),
    ('03','交往','关系建立','跨部门沟通，把技术语言翻译成业务语言，和领域专家建立信任。'),
    ('04','责任','执行力','言而有信，整改、复核、抽查一盯到底，闭环留痕。'),
    ('05','自信','影响力','评审桌上敢下结论、敢签字、敢承担。'),
]
for i,(num,name,domain,txt) in enumerate(gallup):
    y = 126 + i*66
    s += card(39.6, y, 405, 58, topbar=False)
    s += shape_text(48, y+6, 34, 46, [para(num, fs=15, bold=True, color=BLUE, align='center', line=1.0)], fs=15, bold=True, color=BLUE, align='center', line=1.0, valign='middle')
    s += shape_text(86, y+5, 348, 48, [
        para([(name, {'fs':11.8,'bold':True,'color':BODY}), ('　'+domain, {'fs':7.2,'color':MUTED})], fs=11.8, line=1.15),
        para(txt, fs=8.4, color=BODY, line=1.3),
    ], fs=8.4, line=1.3, valign='middle')
s += shape_text(39.6, 468, 405, 12, [para('来源：Meng-Fanchun-SF_TOP_5.pdf（CliftonStrengths 评估报告，2020-07-30）。', fs=6.2, color=MUTED, line=1.2)], fs=6.2, color=MUTED, line=1.2)

s += shape_text(458, 108, 462, 16, [para('硬证据：项目 · 研究 · 评审 · 认证', fs=10.6, bold=True, color=BLUE, line=1.2)], fs=10.6, bold=True, color=BLUE, line=1.2)
cards7 = [
    ('评审身份', '运维领域技术评审 评委 / RAC 评审 委员 / 部五小创新 评委 / 集采 AI 储备供应商 评审成员；评审桌的两边我都坐过。'),
    ('项目与业绩', '23 年条线；枢纽运行 IT 一期 2,725 万元、45 人、排序第2；数据存储扩容 / 存储应急项目经理；灾备咨询、IT 灾备建设咨询；中航 AI+ 平台。'),
    ('研究与认证', '4 份单位级研究：灾备设计建设指引、KMS 应用研究、LLM 开发平台企业部署、AI 算力资源规划；PMP、TOGAF 9、ITIL v3、Oracle OCP、阿里云 ACP、Udacity 数据 / ML / 数据科学 3 门。'),
    ('资质与绩效', '2023 年通过资深级专业技术岗位资质评审；近三年绩效连续 A（2023—2025）；2026 年算力费用实际 615.6 万元、表内节约 563.1 万元、降幅 49%。'),
]
for i,(t,b) in enumerate(cards7):
    col=i%2; row=i//2
    x=458+col*238; y=124+row*108
    s += card(x, y, 226, 98, topbar=False)
    s += shape_text(x+8, y+5, 210, 90, [
        para(t, fs=9.2, bold=True, color=BLUE, line=1.2),
        para(b, fs=7.4, color=BODY, line=1.3),
    ], fs=7.4, line=1.3, valign='middle')
s += card(458, 348, 462, 144, fill=LIGHTBLUE, border=None)
s += shape_text(470, 354, 438, 134, [
    para('短板与补法（不回避）', fs=10.0, bold=True, color=BLUE, line=1.2),
    para([('不在管控部门任职 → ', {'bold':True,'color':BLUE}), ('用 1 个季度适应口径、文书与流程，先把《作业指导书》《材料清单》吃透。', {})], fs=7.9, line=1.3),
    para([('视角偏生产侧 → ', {'bold':True,'color':BLUE}), ('用机制约束自己：预审五问、架构遵从检查表，避免只从实现角度看方案。', {})], fs=7.9, line=1.3),
    para([('体系化撰写不足 → ', {'bold':True,'color':BLUE}), ('把实践总结沉淀为要点库、检查表、案例集，接受评审与复用检验。', {})], fs=7.9, line=1.3),
    para('SFIA 能力自评：安全、信任与治理 2.25→3.75；生态协作与客户互动 2.50→4.00；产品思维与价值交付 2.80→4.20（《2027 年工作思路》）。', fs=7.3, color=MUTED, line=1.3),
    para('《个人成长地图》SFIA 画像：Knowledge Management 与 Enterprise and Business Architecture 缺口最大（3→5）——正好对应技术办要补的课。', fs=7.3, color=MUTED, line=1.3),
], fs=7.6, line=1.3)
open(os.path.join(OUT,'p07.xml'),'w',encoding='utf-8').write(wrap_slide(s))

# ============ P9 refined ============
s = header('结语　把判断前移，把标准留下', 9)
s += shape_text(150, 123, 660, 52, [para('行远自迩　登高自卑', fs=34, bold=True, color=BLUE, align='center', line=1.2)], fs=34, bold=True, color=BLUE, align='center', line=1.2)
s += shape_text(150, 178, 660, 16, [para('——《礼记·中庸》第十五章　行远必自迩，登高必自卑', fs=9.6, color=MUTED, align='center', line=1.2)], fs=9.6, color=MUTED, align='center', line=1.2)
s += card(89.6, 210, 370, 136)
s += shape_text(101, 218, 348, 122, [
    para('2026｜把地基打稳', fs=13.0, bold=True, color=BLUE, line=1.2),
    para('算力铺底、台账留痕、知识库与工具链成型；从存储运维到 AI 平台，解决「有没有」。', fs=9.6, color=BODY, line=1.4),
    para('四份单位级研究 · 379.6 人天投入 · 454 篇知识库', fs=8.2, color=MUTED, line=1.35),
], fs=9.6, line=1.4, valign='middle')
s += card(499.6, 210, 370, 136)
s += shape_text(511, 218, 348, 122, [
    para('2027｜把路走远', fs=13.0, bold=True, color=BLUE, line=1.2),
    para('评审守关口、标准立尺子、知识沉下来；把规划与架构要求落进项目，回答「用得好不好」。', fs=9.6, color=BODY, line=1.4),
    para('学—沉—萃—落：五问预审 · 三件合一 · 案例集 · AI 萃取试点', fs=8.2, color=MUTED, line=1.35),
], fs=9.6, line=1.4, valign='middle')
s += shape_text(150, 366, 660, 36, [para('学得深　沉得下　萃得快　落得实', fs=21, bold=True, color=BLUE, align='center', line=1.2)], fs=21, bold=True, color=BLUE, align='center', line=1.2)
s += shape_text(150, 410, 660, 16, [para('把一个人的经验，变成组织可复用的标准。', fs=10.4, color=MUTED, align='center', line=1.2)], fs=10.4, color=MUTED, align='center', line=1.2)
s += shape_text(300, 448, 360, 30, [
    para('技术管理办公室 信息技术序列高级岗位', fs=8.6, color=MUTED, align='center', line=1.2),
    para('孟繁春　2026.12', fs=11.4, bold=True, color=BODY, align='center', line=1.2),
], fs=8.6, color=MUTED, align='center', line=1.2)
open(os.path.join(OUT,'p09.xml'),'w',encoding='utf-8').write(wrap_slide(s))
print('refined pages written')
