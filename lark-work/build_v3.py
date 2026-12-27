# -*- coding: utf-8 -*-
import os, importlib.util, re, html
BASE=r'C:\dsh\dw-plugin\lark-work'; OUT=os.path.join(BASE,'pages_v3'); os.makedirs(OUT,exist_ok=True)
spec=importlib.util.spec_from_file_location('bs', os.path.join(BASE,'build_slides.py'))
mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
header, shape_text, card, rect, line, img, wrap_slide, para = mod.header, mod.shape_text, mod.card, mod.rect, mod.line, mod.img, mod.wrap_slide, mod.para
BLUE, BODY, MUTED, LIGHT, BORDER, LIGHTBLUE = mod.BLUE, mod.BODY, mod.MUTED, mod.LIGHT, mod.BORDER, mod.LIGHTBLUE

def save(name, xml): open(os.path.join(OUT,name),'w',encoding='utf-8').write(xml)

# ============ P2 ============
s = header('AI+平台算力优化　统一纳管、三措降本', 2)
s += shape_text(39.6, 96, 880.56, 48, [
    para([('项目定位｜', {'color':BLUE,'bold':True}), ('集团级人工智能平台，统一纳管算力、模型、数据与智能体。', {})], fs=8.6),
    para([('三项优化｜', {'color':BLUE,'bold':True}), ('① 推理框架优化　② MaaS平台接入　③ 类CUDA设备试用', {})], fs=8.6),
    para([('落地节点｜', {'color':BLUE,'bold':True}), ('4月 dsv4模型 MaaS接入 → 7月 自有上线 → 类CUDA算力机上线', {})], fs=8.6),
], fs=8.6, line=1.35)
s += img(39.6, 150, 640, 239.76, 'p2_table.png')
# right two cards
s += card(694, 150, 226, 116)
s += shape_text(704, 158, 208, 100, [
    para('2026年原计划', fs=9.4, bold=True, color=BODY, line=1.2),
    para([('1,207.6',{'fs':28,'bold':True,'color':BLUE}), (' 万元',{'fs':10,'bold':True,'color':BLUE})], fs=28, bold=True, color=BLUE, line=1.05),
    para('以实际用量、租用价格与优化前的机台规模测算', fs=7.0, color=MUTED, line=1.2),
], fs=8.6, line=1.2, valign='middle')
s += card(694, 274, 226, 116)
s += shape_text(704, 282, 208, 100, [
    para('三项措施完成后', fs=9.4, bold=True, color=BODY, line=1.2),
    para([('615.6',{'fs':28,'bold':True,'color':BLUE}), (' 万元',{'fs':10,'bold':True,'color':BLUE})], fs=28, bold=True, color=BLUE, line=1.05),
    para('较原计划下降 49%', fs=8.4, bold=True, color=BLUE, line=1.2),
], fs=8.6, line=1.2, valign='middle')
# bottom three explanation cards
mini = [
    ('① 推理框架优化', '优化大模型推理框架与底层资源配置（批处理、KV缓存、算子融合、量化等），提升单机吞吐与响应速度——同等算力下承载更多请求。'),
    ('② MaaS平台接入', 'MaaS（Model as a Service，模型即服务）通过API按量调用外部大模型服务；适合非敏感、长尾与波峰需求，按用付费、弹性伸缩。'),
    ('③ 类CUDA设备试用', '类CUDA指兼容CUDA生态的国产AI加速卡；试点验证兼容性、性能与性价比，为自建算力补齐技术路线，降低单一生态依赖。'),
]
for i,(t,b) in enumerate(mini):
    x = 39.6 + i*217.9
    s += card(x, 400, 204, 84)
    s += shape_text(x+8, 405, 188, 74, [
        para(t, fs=9.0, bold=True, color=BLUE, line=1.2),
        para(b, fs=7.1, color=BODY, line=1.32),
    ], fs=7.1, line=1.32)
# bottom callout
s += card(39.6, 490, 880.56, 18, fill=LIGHTBLUE, border=None, topbar=False)
s += shape_text(48, 491, 864, 16, [para([('算力规模未变，产出翻三倍：', {'bold':True,'color':BLUE}), ('9台租用 + 2台自建 = 11台算力机，全年总量未变；可提供的日均Token算力由年初10亿提升至30亿。', {'color':BODY})], fs=8.6, line=1.2)], fs=8.6, line=1.2)
save('p02.xml', wrap_slide(s,'pYQ'))

# ============ P3 ============
s = header('代表性研究报告　知识管理 · 大模型平台 · AI算力规划', 3)
s += card(39.6, 96, 540, 396)
s += shape_text(52, 102, 400, 16, [para('重点研究 ③ AI算力规划', fs=10.8, bold=True, color=BLUE, line=1.2)], fs=10.8, bold=True, color=BLUE, line=1.2)
s += shape_text(52, 121, 516, 28, [
    para('两方式三渠道 · 三年产能与成本测算 · 三年运行成本约0.9亿元', fs=8.8, color=BODY, line=1.25),
    para('结论：小规模自建锁长期成本，云租用做弹性主力，MaaS承接长尾与削峰。', fs=8.4, color=MUTED, line=1.25),
], fs=8.6, line=1.25)
s += img(74, 152, 470, 470*1838/2618, 'p3_r3_tiled.jpg')
# right card 1
s += card(592, 96, 327.6, 190)
s += shape_text(600, 102, 312, 16, [para('①《知识管理系统应用研究》', fs=9.8, bold=True, color=BLUE, line=1.2)], fs=9.8, bold=True, color=BLUE, line=1.2)
s += shape_text(600, 122, 176, 154, [
    para('问题：知识孤岛、信息过载、技术迭代。', fs=7.9, line=1.34),
    para('框架：KMS概念—框架—功能—实施；DIKW与SECI知识转化。', fs=7.9, line=1.34),
    para('落点：萃取—发布—应用闭环；选型看分类、检索、更新与权限。', fs=7.9, line=1.34),
], fs=7.9, line=1.34)
s += img(783, 118, 136, 136*1350/1172, 'p3_r1_tiled.jpg')
# right card 2
s += card(592, 296, 327.6, 196)
s += shape_text(600, 302, 312, 16, [para('②《大模型平台企业部署研究》', fs=9.2, bold=True, color=BLUE, line=1.2)], fs=9.2, bold=True, color=BLUE, line=1.2)
s += shape_text(600, 322, 176, 160, [
    para('问题：大模型如何进企业、平台怎么选、部署怎么走。', fs=7.7, line=1.34),
    para('框架：数据/用例/交互三要素；智能体、推理、训练、数据四类服务。', fs=7.7, line=1.34),
    para('路径：初期租用公域 → 中期公域私有 → 长期自建私域。', fs=7.7, line=1.34),
], fs=7.7, line=1.34)
s += img(783, 314, 124, 124*1747/1264, 'p3_r2_tiled.jpg')
save('p03.xml', wrap_slide(s,'pYc'))

# ============ P4 ============
s = header('运维AI先锋队接口人　推动部门把AI变成团队生产力', 4)
s += shape_text(39.6, 94, 880.56, 14, [para('角色：需求归集 · 场景陪跑 · 培训领学 · 成果台账　｜　首批17名队员，覆盖一线运维、技术专业与运维管控', fs=7.8, color=MUTED, line=1.2)], fs=7.8, color=MUTED, line=1.2)
s += img(39.6, 114, 380, 380*1080/2398, 'p4_training.jpg')
s += shape_text(39.6, 288, 380, 13, [para('2026-10-26—27 ·《大模型智能体开发实战应用》集中培训：线下授课 + 实操演练（30人）', fs=6.8, color=MUTED, line=1.2)], fs=6.8, color=MUTED, line=1.2)
s += shape_text(39.6, 306, 380, 14, [para('怎么干的：建机制、带队伍、抓场景、出成果', fs=9.8, bold=True, color=BLUE, line=1.2)], fs=9.8, bold=True, color=BLUE, line=1.2)
steps = [
    ('01 建机制', '任务清单 / 工作记录 / 工作总结 / 知识库统计 四表联动，任务全周期留痕。'),
    ('02 带队伍', '知识层 → 数据层 → 智能体层 → 综合应用，四类工具全部上机实操。'),
    ('03 抓场景', '工单、知识库、智能体等5个场景在跑；2个应用关闭收口。'),
    ('04 出成果', '知识库454篇、累计访问12,894次、覆盖405人。'),
]
for i,(t,b) in enumerate(steps):
    y = 325 + i*38
    s += shape_text(39.6, y, 380, 36, [para([(t+'　', {'bold':True,'color':BLUE,'fs':8.6}), (b, {'fs':8.0})], fs=8.0, line=1.3)], fs=8.0, line=1.3)
stats = [
    ('454','篇','知识库页面','2026年7—11月口径'),
    ('12,894','次','累计访问次数','2026年7—11月累计'),
    ('405','人','累计访问人数','知识库运营看板口径'),
    ('379.6','人天','累计投入','等效传统开发870.0人天（×2.3）'),
    ('21','项','AI任务','241条工作记录 / 40条总结 / 12条统计'),
    ('5+2','','场景在跑 / 应用关闭','5个场景在跑 · 2个应用关闭收口'),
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
    para('群里的102天，也是成绩的一部分', fs=10.6, bold=True, color=BLUE, line=1.2),
    para('13位同事主动发言 · 102天持续推进 · 342条群消息 · 55张实操截图', fs=8.6, color=BODY, line=1.35),
    para('Q3完成2个AI应用，为运维增加0.2个绩效点；综保单身公寓知识问答、应急培训数字员工2个应用关闭收口，成果可移交、可复用。', fs=8.1, color=BODY, line=1.35),
    para('方法沉淀：四层能力递进培养（知识→数据→智能体→综合应用）、四类工具上机实操、以任务台账驱动落地。', fs=8.1, color=BODY, line=1.35),
    para('把「培训」变成「上岗」：培训两天30人；知识库访问从0到1.29万次，覆盖405人。', fs=8.1, color=BODY, line=1.35),
], fs=8.2, line=1.35)
save('p04.xml', wrap_slide(s,'pYz'))

# ============ P5 ============
s = header('AI技能和应用落地　四个正在用的真实产出', 5)
cols = [
    dict(tag='技能｜日常工具', name='可编辑图生成', desc='一句话生成可编辑SVG画板：组织架构、时间线、流程图，节点、连线、配色都能改；应用市场333次添加，最新v1.0.5。', img='p5_skill_long.jpg', iw=194, ih=194*1056/860, bottom='示例：2张可编辑画板（组织架构图 / 产品时间线）', extra='应用市场：333次添加 · v1.0.5 · 2026.09.16更新'),
    dict(tag='AI应用｜专业工具', name='数据预测工作台', desc='读取飞书表格或上传数据，自动选择最优模型预测年底运营指标；示例：预测期末值4、期末累积值713，历史113天 / 预测53天。', img='p5_predict_long.jpg', iw=159, ih=159*1447/820, bottom='示例：预测期末值4 · 期末累积值713', extra='自动选择阻尼趋势（增长放缓）· 95%置信区间'),
    dict(tag='AI应用｜专项分析', name='运维AI人天核算', desc='四本账合计379.6人天，等效传统开发870.0人天（×2.3）；应用开发210.7、学习实践121.1、协同治理33.1、平台运维14.7。', img='p5_humandays_long.jpg', iw=154, ih=154*1495/820, bottom='台账留痕80.4人天，占四本账21%', extra='高频参与6人 · 60人周 · 人均54.2人天'),
    dict(tag='AI应用｜互动学习', name='算法图解', desc='《算法图解》互动学习课堂：13章 · 49个可交互实验 · 15个书外扩展；二分查找、背包DP等随点随玩，还能检查掌握情况。', img='p5_algo_long.jpg', iw=141, ih=141*1625/820, bottom='13章 · 49个可交互实验 · 15个书外扩展', extra='离线可用 · 0外部依赖 · 支持掌握检查'),
]
for i,c in enumerate(cols):
    x = 39.6 + i*223.33
    s += card(x, 96, 210, 396)
    s += shape_text(x+9, 104, 192, 13, [para(c['tag'], fs=7.6, bold=True, color=BLUE, line=1.2)], fs=7.6, bold=True, color=BLUE, line=1.2)
    s += shape_text(x+9, 117, 192, 18, [para(c['name'], fs=12.2, bold=True, color=BODY, line=1.2)], fs=12.2, bold=True, color=BODY, line=1.2)
    s += shape_text(x+9, 137, 192, 40, [para(c['desc'], fs=7.1, color=MUTED, line=1.3)], fs=7.1, color=MUTED, line=1.3)
    iw=c['iw']; ih=c['ih']; ix = x + (210-iw)/2; iy = 180
    s += img(ix, iy, iw, ih, c['img'])
    s += shape_text(x+9, 465, 192, 14, [para(c['bottom'], fs=7.0, bold=True, color=BLUE, line=1.2)], fs=7.0, bold=True, color=BLUE, line=1.2)
    if c.get('extra'):
        s += shape_text(x+9, 479, 192, 12, [para(c['extra'], fs=6.2, color=MUTED, line=1.2)], fs=6.2, color=MUTED, line=1.2)
save('p05.xml', wrap_slide(s,'pYY'))

# ============ P6 ============
s = header('岗位理解　把规划与架构要求落进项目', 6)
# column headings
s += shape_text(39.6, 98, 424, 16, [para('《技术评审管理办法》：岗位职责（是什么）', fs=10.6, bold=True, color=BLUE, line=1.2)], fs=10.6, bold=True, color=BLUE, line=1.2)
s += shape_text(463.5, 99, 20, 16, [para('→', fs=12, bold=True, color=BLUE, align='center', line=1.2)], fs=12, bold=True, color=BLUE, align='center', line=1.2)
s += shape_text(479, 98, 441.5, 16, [para('2027年三个落点（怎么干）', fs=10.6, bold=True, color=BLUE, line=1.2)], fs=10.6, bold=True, color=BLUE, line=1.2)
left_rows = [
    ('01', '关口｜先评审后实施，一链到底', ['立项、重大变更、设备需求、实施方案、试运行、终验全链评审，先评审后实施；领域评审未通过不得提请技术办评审，技术办对领域评审有审查权、可要求补充或退回。', '500万元及以上、核心及重要自研项目：评审组长由主管部领导或其指定的技术办高级经理级领导担任；500万元以上评委4—6人，以下不少于3人。']),
    ('02', '标准｜把一次判断沉淀为可复用的尺子', ['结论三种：通过 / 不通过 / 取消；以《技术评审作业指导书》与相关技术标准为尺子。', '《项目评审材料清单》是上会必附；作业指导书按评审类型分章、要点以★/○分级。']),
    ('03', '闭环｜整改、重评、抽查形成回路', ['整改原则上5个工作日内完成并复核；重大变更重评；年度抽查以重大偏离为线索，可责令整改或停工。', '退回要给理由、结论要可追溯；每条意见建台账（责任人 / 验证方式 / 不整改的后果）。']),
]
right_rows = [
    ('01', '准入｜AI应用与资产统一登记、分类分级', ['1,029个AI场景需要收敛；妙搭应用、智能体、模型、工具统一登记和关联管理；按业务影响、数据敏感程度、执行权限分类分级。', '接入生产核实条件、发布前过安全测评；上线审核「三件合一」（测评结论+整改复查记录+上线审核表）。']),
    ('02', '衔接｜一季度完成在建项目需求与能力供给梳理', ['技术办协调规划与架构要求；项目负责人对项目效果负责，公共团队对承诺提供的能力负责。', '一季度完成在建项目需求与能力供给梳理；需求预审清单加一列「可复用公共能力与资产」。']),
    ('03', '持续｜架构遵从性检查 + 运营评价与退出', ['架构指导与遵从性检查嵌入需求、方案、建设、运行全过程；必须项/禁止项检查表挂进方案评审模板。', '平台、模型、知识、工具与智能体定期复核：继续投入 / 优化 / 合并 / 退出；算力与Token运营——12月23日AI研讨会本人领回待办。']),
]
ys=[120, 246, 372]; hs=[118, 118, 120]
for (num,t,ps),y,h in zip(left_rows,ys,hs):
    s += card(39.6, y, 424, h)
    s += shape_text(49, y+6, 405, 16, [para([(num+'　',{'fs':11,'bold':True,'color':BLUE}), (t,{'fs':10.2,'bold':True,'color':BLUE})], fs=10.2, bold=True, color=BLUE, line=1.2)], fs=10.2, bold=True, color=BLUE, line=1.2)
    s += shape_text(49, y+25, 406, h-29, [para(x, fs=8.0, color=BODY, line=1.32) for x in ps], fs=8.0, line=1.32)
for (num,t,ps),y,h in zip(right_rows,ys,hs):
    s += card(479, y, 441.5, h)
    s += shape_text(489, y+6, 422, 16, [para([(num+'　',{'fs':11,'bold':True,'color':BLUE}), (t,{'fs':9.9,'bold':True,'color':BLUE})], fs=9.9, bold=True, color=BLUE, line=1.2)], fs=9.9, bold=True, color=BLUE, line=1.2)
    s += shape_text(489, y+25, 422, h-29, [para(x, fs=7.9, color=BODY, line=1.32) for x in ps], fs=7.9, line=1.32)
save('p06.xml', wrap_slide(s))

# ============ P7 ============
s = header('本人匹配　从运维岗位到技术办评审与技术管控岗位', 7)
s += shape_text(39.6, 93, 880.56, 14, [para('从具体到抽象，从领域到全面', fs=9.2, bold=True, color=BLUE, line=1.2)], fs=9.2, bold=True, color=BLUE, line=1.2)
# left
s += shape_text(39.6, 112, 405, 16, [para('个人特质｜盖洛普优势测评', fs=10.8, bold=True, color=BLUE, line=1.2)], fs=10.8, bold=True, color=BLUE, line=1.2)
s += shape_text(39.6, 130, 405, 28, [para('盖洛普 CliftonStrengths 测评（2020-07）显示：学习、分析居前两位，交往、责任、自信依次位列第3—5位——这是我的个人特质。', fs=8.3, color=BODY, line=1.3)], fs=8.3, line=1.3)
gallup = [
    ('01','学习','战略思维','求知欲强，享受学习过程，持续输入新知识。'),
    ('02','分析','战略思维','喜欢追根究底，用事实、数据和逻辑看问题。'),
    ('03','交往','关系建立','重视亲密关系，愿意与伙伴共同达成目标。'),
    ('04','责任','执行力','言而有信，承诺的事会跟踪到底。'),
    ('05','自信','影响力','内心有准则，对自己的判断和能力有信心。'),
]
for i,(num,name,domain,txt) in enumerate(gallup):
    y = 160 + i*62
    s += card(39.6, y, 405, 56, topbar=False)
    s += shape_text(48, y+5, 34, 46, [para(num, fs=14.5, bold=True, color=BLUE, align='center', line=1.0)], fs=14.5, bold=True, color=BLUE, align='center', line=1.0, valign='middle')
    s += shape_text(86, y+4, 348, 48, [
        para([(name, {'fs':11.5,'bold':True,'color':BODY}), ('　'+domain, {'fs':7.2,'color':MUTED})], fs=11.5, line=1.15),
        para(txt, fs=8.2, color=BODY, line=1.28),
    ], fs=8.2, line=1.28, valign='middle')
# right
s += shape_text(458, 112, 462, 16, [para('岗位价值｜从评审与技术管控角度看', fs=10.8, bold=True, color=BLUE, line=1.2)], fs=10.8, bold=True, color=BLUE, line=1.2)
s += shape_text(458, 130, 462, 28, [para('对照评审与技术管控岗位：对项目的了解程度、研究的认真程度、资质与绩效，是我能带来的四个价值。', fs=8.3, color=BODY, line=1.3)], fs=8.3, line=1.3)
cards7 = [
    ('对项目的了解程度', '23年信息技术条线；做过项目经理也做过组员，懂项目全周期与落地难点。'),
    ('研究的认真程度', '4份单位级研究（AI算力规划、知识管理、大模型平台部署、灾备设计指引）；能把研究结论转成评审要点。'),
    ('资质', '2023年通过资深级专业技术岗位资质评审；RAC、领域技术评审、五小创新、集采AI储备供应商评审专家库成员。'),
    ('绩效', '近三年绩效连续A（2023—2025）；2026年推进AI+平台算力优化，原计划1,207.6万元→实际615.6万元，降幅49%。'),
]
for i,(t,b) in enumerate(cards7):
    col=i%2; row=i//2
    x=458+col*238; y=164+row*128
    s += card(x, y, 226, 118, topbar=False)
    s += shape_text(x+9, y+8, 208, 104, [
        para(t, fs=9.6, bold=True, color=BLUE, line=1.2),
        para(b, fs=7.9, color=BODY, line=1.32),
    ], fs=7.9, line=1.32, valign='middle')
s += shape_text(458, 440, 462, 40, [para('从具体到抽象，从领域到全面——把生产一线的经验，转化为技术办的评审判断与标准沉淀。', fs=9.6, bold=True, color=BLUE, line=1.3)], fs=9.6, bold=True, color=BLUE, line=1.3)
save('p07.xml', wrap_slide(s))

# ============ P8 ============
s = header('工作思路　学·沉·萃·落：把个人经验变成组织能力', 8)
s += shape_text(39.6, 93, 880.56, 14, [para('方法：学框架 → 沉案例 → 萃知识 → 嵌流程　｜　先「落」出成效、再「沉」成资产', fs=9.2, bold=True, color=BLUE, line=1.2)], fs=9.2, bold=True, color=BLUE, line=1.2)
left8 = [
    ('01','学框架 · 对标准','深入请教学习各领域框架及规范知识：TOGAF、ITIL 4、DAMA-DMBOK、数据安全与AI治理规范；向领域专家请教，建立《领域框架与规范知识地图》。','第一年：3个领域知识地图 · 5位专家访谈 · 1套现行规范清单'),
    ('02','沉案例 · 出隐性','积累深化输出隐性知识：把评审判断、故障经验、关键决策写成「情境—判断—证据—边界」；评审复盘、案例集、要点库。','第一年：每月2篇评审复盘 · 每季1册案例集 · 100张评审要点卡'),
    ('03','萃知识 · 建资产','用智能工具推动领域知识萃取：访谈转写 → 要点抽取 → 归类入框架 → 生成知识卡片；用RAG把规范、案例变成可查询的问答。','第一年：1个萃取试点 · 100张知识卡片 · 引用可追溯到条款'),
    ('04','嵌流程 · 提效率','规范实施落地效率：把规范转成预审五问、三件合一、架构遵从检查表；嵌入评审流程，让规范可执行、可检查、可复核。','第一年：五问预审覆盖100% · 三件合一上线 · 重复问题率下降'),
]
for i,(num,title,body,metric) in enumerate(left8):
    y = 110 + i*96
    s += card(39.6, y, 430, 87)
    s += shape_text(50, y+6, 408, 18, [para([(num+'　',{'fs':11,'bold':True,'color':BLUE}), (title,{'fs':10.2,'bold':True,'color':BLUE})], fs=10.2, bold=True, color=BLUE, line=1.2)], fs=10.2, bold=True, color=BLUE, line=1.2)
    s += shape_text(50, y+25, 410, 38, [para(body, fs=7.7, color=BODY, line=1.3)], fs=7.7, line=1.3)
    s += shape_text(50, y+63, 410, 14, [para(metric, fs=7.0, color=MUTED, line=1.2)], fs=7.0, color=MUTED, line=1.2)
# quadrant
qx,qy,qw,qh = 486,112,434,370
s += card(qx,qy,qw,qh, fill=LIGHT, border=BORDER, topbar=False)
# quadrant fills: TL, TR, BL, BR
s += rect(qx+1, qy+1, qw/2-1, qh/2-1, 'rgba(240, 246, 253, 1)')
s += rect(qx+qw/2, qy+1, qw/2-1, qh/2-1, 'rgba(227, 238, 251, 1)')
s += rect(qx+1, qy+qh/2, qw/2-1, qh/2-1, 'rgba(251, 252, 254, 1)')
s += rect(qx+qw/2, qy+qh/2, qw/2-1, qh/2-1, 'rgba(240, 246, 253, 1)')
# axes
s += line(qx+qw/2, qy+2, qx+qw/2, qy+qh-2, color='rgba(150, 166, 185, 1)', width=1.0)
s += line(qx+2, qy+qh/2, qx+qw-2, qy+qh/2, color='rgba(150, 166, 185, 1)', width=1.0)
# axis labels (inside)
s += shape_text(qx+10, qy+5, 300, 13, [para('↑ 沉淀潜力（跨年可复用）', fs=7.4, color=MUTED, line=1.2)], fs=7.4, color=MUTED, line=1.2)
s += shape_text(qx+30, qy+qh-18, 394, 13, [para('当期部门价值（今年能兑现）→', fs=7.4, color=MUTED, align='right', line=1.2)], fs=7.4, color=MUTED, align='right', line=1.2)
# quadrant names
s += shape_text(qx+12, qy+24, 120, 13, [para('长期资产区', fs=7.6, bold=True, color=MUTED, line=1.2)], fs=7.6, bold=True, color=MUTED, line=1.2)
s += shape_text(qx+qw-112, qy+24, 100, 13, [para('优先杠杆区', fs=7.6, bold=True, color=BLUE, align='right', line=1.2)], fs=7.6, bold=True, color=BLUE, align='right', line=1.2)
s += shape_text(qx+12, qy+qh/2+22, 120, 13, [para('基础投入区', fs=7.6, bold=True, color=MUTED, line=1.2)], fs=7.6, bold=True, color=MUTED, line=1.2)
s += shape_text(qx+qw-112, qy+qh/2+22, 100, 13, [para('当期见效区', fs=7.6, bold=True, color=MUTED, align='right', line=1.2)], fs=7.6, bold=True, color=MUTED, align='right', line=1.2)
# points: (num, x, y, title, summary, metric, highlight)
pts = [
    ('01', qx+28, qy+qh-96, '学框架 · 对标准', '先建框架地图，再谈条款；\n评审口径才有共同语言', '3个领域知识地图', False),
    ('02', qx+28, qy+70, '沉案例 · 出隐性', '把「我觉得」写成\n「依据是什么、边界在哪」', '每月2篇复盘 · 每季1册案例', False),
    ('03', qx+qw/2+26, qy+56, '萃知识 · 建资产', '把专家脑中的判断，\n变成可检索的知识卡片', '1个萃取试点 · 100张卡片', True),
    ('04', qx+qw/2+26, qy+qh-96, '嵌流程 · 提效率', '把规范变成清单和模板，\n嵌进评审流程', '五问预审覆盖100%', False),
]
for num, px, py, title, summ, met, hi in pts:
    dotc = BLUE if hi else ACCENT if False else BLUE
    s += rect(px, py, 20, 20, dotc, typ='ellipse')
    s += shape_text(px, py+2, 20, 14, [para(num, fs=7.6, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0)], fs=7.6, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0)
    s += shape_text(px+26, py-6, 170, 46, [
        para(title, fs=10.0, bold=True, color=BODY, line=1.15),
        para(summ.replace('\n',' '), fs=7.6, color=BODY, line=1.22),
    ], fs=7.6, line=1.22)
    s += shape_text(px+26, py+40, 170, 13, [para(met, fs=6.9, color=MUTED, line=1.2)], fs=6.9, color=MUTED, line=1.2)
save('p08.xml', wrap_slide(s))

# ============ P9 ============
s = header('结语　把判断前移，把标准留下', 9)
s += shape_text(150, 122, 660, 52, [para('行远自迩，登高自卑', fs=34, bold=True, color=BLUE, align='center', line=1.2)], fs=34, bold=True, color=BLUE, align='center', line=1.2)
s += shape_text(150, 178, 660, 16, [para('——《礼记·中庸》第十五章　行远必自迩，登高必自卑', fs=9.6, color=MUTED, align='center', line=1.2)], fs=9.6, color=MUTED, align='center', line=1.2)
s += card(89.6, 210, 370, 128)
s += shape_text(101, 218, 348, 114, [
    para('把地基打稳', fs=13.4, bold=True, color=BLUE, line=1.2),
    para('算力铺底、台账留痕、知识库与工具链成型；从存储运维到AI平台，解决「有没有」。', fs=10.2, color=BODY, line=1.4),
], fs=10.2, line=1.4, valign='middle')
s += card(499.6, 210, 370, 128)
s += shape_text(511, 218, 348, 114, [
    para('把路走远', fs=13.4, bold=True, color=BLUE, line=1.2),
    para('评审守关口、标准立尺子、知识沉下来；把规划与架构要求落进项目，回答「用得好不好」。', fs=10.2, color=BODY, line=1.4),
], fs=10.2, line=1.4, valign='middle')
s += shape_text(150, 356, 660, 36, [para('学得深　沉得下　萃得快　落得实', fs=21, bold=True, color=BLUE, align='center', line=1.2)], fs=21, bold=True, color=BLUE, align='center', line=1.2)
s += shape_text(300, 418, 360, 36, [
    para('技术管理办公室 信息技术序列高级岗位', fs=8.8, color=MUTED, align='center', line=1.2),
    para('孟繁春　2026.12', fs=10.4, color=MUTED, align='center', line=1.2),
], fs=8.8, color=MUTED, align='center', line=1.2)
s += shape_text(150, 468, 660, 20, [para('汇报完毕，恳请各位评委批评指正。', fs=11.6, color=BLUE, align='center', line=1.2)], fs=11.6, color=BLUE, align='center', line=1.2)
save('p09.xml', wrap_slide(s))

print('v3 pages written', sorted(os.listdir(OUT)))
