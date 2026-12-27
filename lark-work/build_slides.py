# -*- coding: utf-8 -*-
import os, json, html
BASE = r'C:\dsh\dw-plugin\lark-work'
OUT = os.path.join(BASE, 'pages')
os.makedirs(OUT, exist_ok=True)
tokens = json.load(open(os.path.join(BASE,'tokens.json'),encoding='utf-8'))
FONT = 'Microsoft YaHei'
BODY = 'rgba(31, 35, 41, 1)'
BLUE = 'rgba(31, 78, 121, 1)'
MUTED = 'rgba(91, 100, 112, 1)'
LIGHT = 'rgba(247, 249, 252, 1)'
BORDER = 'rgba(217, 224, 232, 1)'
PAGENUM = 'rgba(154, 163, 175, 1)'
ACCENT = 'rgba(46, 107, 164, 1)'
LIGHTBLUE = 'rgba(232, 240, 254, 1)'

def esc(s):
    return html.escape(str(s), quote=False)

def run(text, fs=None, color=None, bold=None, font=FONT):
    attrs = []
    if color is not None: attrs.append(f'color="{color}"')
    if fs is not None: attrs.append(f'fontSize="{fs}"')
    attrs.append(f'fontFamily="{font}"')
    if bold is not None: attrs.append(f'bold="{str(bold).lower()}"')
    attrs.append('italic="false" strikethrough="false" underline="false"')
    return f'<span {" ".join(attrs)}>{esc(text)}</span>'

def para(runs, fs=10, color=BODY, bold=False, align='left', line=1.4, font=FONT):
    """runs: str or list of (text, overrides dict) or list of dict {text,fs,color,bold}"""
    if isinstance(runs, str):
        inner = run(runs, fs=fs, color=color, bold=bold, font=font)
    else:
        parts=[]
        for r in runs:
            if isinstance(r,str):
                parts.append(run(r, fs=fs, color=color, bold=bold, font=font))
            elif isinstance(r,dict):
                t=r.get('text','')
                parts.append(run(t, fs=r.get('fs',fs), color=r.get('color',color), bold=r.get('bold',bold), font=r.get('font',font)))
            else:
                t,ov=r
                parts.append(run(t, fs=ov.get('fs',fs), color=ov.get('color',color), bold=ov.get('bold',bold), font=ov.get('font',font)))
        inner=''.join(parts)
    return f'<p textAlign="{align}" lineSpacing="multiple:{line}" defaultTabSize="36">{inner}</p>'

def content(paras, fs=10, color=BODY, bold=False, align='left', line=1.4, valign='top', wrap=False, autofit=False):
    attrs = f'verticalAlign="{valign}" fontSize="{fs}" fontFamily="{FONT}" color="{color}" bold="{str(bold).lower()}" italic="false" underline="false" strikethrough="false" lineSpacing="multiple:{line}" textAlign="{align}" defaultTabSize="36"'
    if wrap: attrs += ' wrap="true"'
    if autofit: attrs += ' autoFit="normal-auto-fit"'
    ps = ''.join(paras)
    return f'<content {attrs}>{ps}</content>'

def shape_text(x,y,w,h, paras, fs=10, color=BODY, bold=False, align='left', line=1.4, valign='top', wrap=False, autofit=False, id=None):
    idattr = f' id="{id}"' if id else ''
    return f'<shape width="{w}" height="{h}" topLeftX="{x}" topLeftY="{y}" type="text"{idattr}>{content(paras, fs=fs, color=color, bold=bold, align=align, line=line, valign=valign, wrap=wrap, autofit=autofit)}</shape>'

def card(x,y,w,h, fill=LIGHT, border=BORDER, radius=True, topbar=True, topbar_fill=BLUE, id=None, topbar_h=3.6):
    preset = ' presetHandlers="7.8408"' if radius else ''
    typ = 'round-rect' if radius else 'rect'
    idattr = f' id="{id}"' if id else ''
    s = f'<shape width="{w}" height="{h}" topLeftX="{x}" topLeftY="{y}"{preset} type="{typ}"{idattr}>'
    s += f'<fill><fillColor color="{fill}"/></fill>'
    if border: s += f'<border color="{border}" width="1" lineJoin="miter" miterLimit="10"/>'
    s += '<content paddingTop="3.6" paddingBottom="3.6" paddingLeft="7.2" paddingRight="7.2" fontSize="16" fontFamily="思源黑体" color="rgba(31, 35, 41, 1)" lineSpacing="multiple:1.2" defaultTabSize="36"><p textAlign="center" lineSpacing="multiple:1.2" defaultTabSize="36"/></content></shape>'
    if topbar:
        s += rect(x, y, w, topbar_h, topbar_fill, id=(id+'-bar' if id else None))
    return s

def rect(x,y,w,h, fill, border=None, id=None, typ='rect'):
    idattr = f' id="{id}"' if id else ''
    s = f'<shape width="{w}" height="{h}" topLeftX="{x}" topLeftY="{y}" presetHandlers="0" type="{typ}"{idattr}><fill><fillColor color="{fill}"/></fill>'
    if border: s += f'<border color="{border}" width="1"/>'
    s += '<content paddingTop="3.6" paddingBottom="3.6" paddingLeft="7.2" paddingRight="7.2" fontSize="16" fontFamily="思源黑体" color="rgba(31, 35, 41, 1)" lineSpacing="multiple:1.2" defaultTabSize="36"><p textAlign="center" lineSpacing="multiple:1.2" defaultTabSize="36"/></content></shape>'
    return s

def line(x1,y1,x2,y2,color='rgba(180, 193, 208, 1)',width=0.8):
    return f'<line startX="{x1}" startY="{y1}" endX="{x2}" endY="{y2}"><border color="{color}" width="{width}"/></line>'

def img(x,y,w,h, key):
    tok = tokens[key]
    return f'<img src="{tok}" width="{w}" height="{h}" topLeftX="{x}" topLeftY="{y}"/>'

def header(title, num):
    s = shape_text(39.6,43.2,777.6,39.6, [para(title, fs=22, bold=True, color=BODY, line=1.2)], fs=22, bold=True, line=1.2)
    s += rect(39.6,83.52,39.6,3.24, BLUE)
    s += rect(82.07992125984254,84.6,838.08,1, 'rgba(217, 224, 232, 1)')
    s += shape_text(813.6,513.36,106.56,18,[para(f'{num:02d} / 09', fs=8.5, color=PAGENUM, align='right', line=1.2)], fs=8.5, color=PAGENUM, align='right', line=1.2)
    return s

def wrap_slide(inner, sid=None):
    idattr = f' id="{sid}"' if sid else ''
    return f'<slide xmlns="https://www.larkoffice.com/sml/2.0"{idattr}><style><fill><fillColor color="rgba(255, 255, 255, 1)"/></fill></style><data>{inner}</data></slide>'

# ---------------- P2 ----------------
s = header('AI平台项目介绍　统一纳管、三措降本', 2)
# intro 3 lines
s += shape_text(39.6,96,880.56,48, [
    para([('项目定位｜', {'color':BLUE,'bold':True}), ('集团级人工智能平台，统一纳管算力、模型、数据与智能体，支撑全集团 AI 应用落地。', {})], fs=8.6),
    para([('2026 三项优化｜', {'color':BLUE,'bold':True}), ('① 推理框架优化　② MaaS 平台接入　③ 类CUDA设备试用', {})], fs=8.6),
    para([('落地节点｜', {'color':BLUE,'bold':True}), ('4月 dsv4 模型 MaaS 接入 → 7月 自有上线 → 9月 2台采购类CUDA算力机上线', {})], fs=8.6),
], fs=8.6, line=1.35)
# table image
s += img(39.6, 150, 640, 239.76, 'p2_table.png')
# right KPI cards
kpis = [
    ('563.1', '万元', '2026 表内累计节约', '降幅 49%（表内口径）'),
    ('615.6', '万元', '实际发生', '原计划 1,207.6 万元 · 实际为原计划 51%'),
    ('9', '台', '12月实际算力主机', '原计划 34 台 · 三项优化持续压降'),
]
y0=150
for i,(num,unit,lab,sub) in enumerate(kpis):
    y = y0 + i*81
    s += card(694, y, 226, 74)
    s += shape_text(702, y+5, 210, 64, [
        para([(num,{'fs':21,'bold':True,'color':BLUE}), (unit,{'fs':8.5,'bold':True,'color':BLUE})], fs=21, bold=True, color=BLUE, line=1.0),
        para(lab, fs=8.2, bold=True, color=BODY, line=1.2),
        para(sub, fs=6.9, color=MUTED, line=1.2),
    ], fs=8.2, line=1.2)
# bottom three mini cards
mini = [
    ('① 推理框架优化', '提速降本：同等负载用更少算力，实际主机数由原计划 34 台压到 9 台（12月）。'),
    ('② MaaS 平台接入', '按量付费、削峰填谷：2026 年 MaaS 接入费用 5.8 万元，用多少付多少。'),
    ('③ 类CUDA设备试用', '验证新路线：9月 2 台类CUDA算力机上线，为后续自建补齐技术路线。'),
]
for i,(t,b) in enumerate(mini):
    x = 39.6 + i*217.9
    s += card(x, 404, 204, 82)
    s += shape_text(x+8, 409, 188, 72, [
        para(t, fs=9.0, bold=True, color=BLUE, line=1.2),
        para(b, fs=7.5, color=BODY, line=1.35),
    ], fs=7.5, line=1.35)
s += shape_text(39.6, 490, 880.56, 12, [para('数据：《持续更新 AI平台费用优化统计》2026 页（2026-12-27 口径）；已剔除单价表；按原表数据重绘，无系统水印。', fs=6.3, color=MUTED)], fs=6.3, color=MUTED)
open(os.path.join(OUT,'p02.xml'),'w',encoding='utf-8').write(wrap_slide(s,'pYQ'))

# ---------------- P3 ----------------
s = header('代表性研究报告　知识管理 → 大模型平台 → AI算力规划', 3)
# left big card
s += card(39.6, 96, 540, 396)
s += shape_text(52, 102, 330, 16, [para('重点研究 ③《AI 算力资源规划》', fs=10.5, bold=True, color=BLUE, line=1.2)], fs=10.5, bold=True, color=BLUE, line=1.2)
s += shape_text(340, 103, 228, 14, [para('2026.11 · 单位级 · 本人第1 · 主责制定', fs=7.2, color=MUTED, align='right', line=1.2)], fs=7.2, color=MUTED, align='right', line=1.2)
s += shape_text(52, 119, 516, 24, [
    para('18 页 · 两方式三渠道 · 2027—2029 年 38 台 / 608 卡 · 三年运行成本约 0.9 亿元', fs=8.3, color=BODY, line=1.25),
    para('结论：小规模自建锁长期成本，云租用做弹性主力，MaaS 承接长尾与削峰。', fs=8.0, color=MUTED, line=1.25),
], fs=8.2, line=1.25)
s += img(59.6, 146, 500, 500*1838/2618, 'p3_r3_tiled.jpg')
# right card 1
s += card(592, 96, 327.6, 190)
s += shape_text(600, 102, 312, 16, [para('①《知识管理系统应用研究》', fs=9.8, bold=True, color=BLUE, line=1.2)], fs=9.8, bold=True, color=BLUE, line=1.2)
s += shape_text(600, 117, 312, 13, [para('2026.08 · 单位级 · 本人第1 · 30 页', fs=7.0, color=MUTED, line=1.2)], fs=7.0, color=MUTED, line=1.2)
s += shape_text(600, 133, 176, 148, [
    para('问题：知识孤岛、信息过载、技术快速迭代。', fs=7.6, line=1.3),
    para('框架：KMS 概念—框架—核心功能—实施策略；DIKW 价值层级与 SECI 知识转化模型。', fs=7.6, line=1.3),
    para('落点：萃取—发布—应用三环闭环；选型看分类组织、检索、动态更新与权限。', fs=7.6, line=1.3),
], fs=7.6, line=1.3)
s += img(783, 128, 130, 130*1350/1172, 'p3_r1_tiled.jpg')
# right card 2
s += card(592, 296, 327.6, 196)
s += shape_text(600, 302, 312, 16, [para('②《大语言模型开发平台企业部署研究》', fs=9.2, bold=True, color=BLUE, line=1.2)], fs=9.2, bold=True, color=BLUE, line=1.2)
s += shape_text(600, 317, 312, 13, [para('2024.10 · 单位级 · 本人第1 · 49 页', fs=7.0, color=MUTED, line=1.2)], fs=7.0, color=MUTED, line=1.2)
s += shape_text(600, 333, 176, 154, [
    para('问题：大模型如何进企业、平台怎么选、部署怎么走。', fs=7.5, line=1.3),
    para('框架：数据 / 用例 / 交互三要素；智能体、推理、训练、数据四类服务组件。', fs=7.5, line=1.3),
    para('路径：初期租用公域 → 中期公域私有服务 → 长期自建私域，按敏感度与规模决策。', fs=7.5, line=1.3),
    para('结论：需求挖掘—评估—选型—部署，给企业一条可落地的路径。', fs=7.5, line=1.3),
], fs=7.5, line=1.3)
s += img(783, 327, 118, 118*1747/1264, 'p3_r2_tiled.jpg')
s += shape_text(39.6, 496, 880.56, 12, [para('图示：三份研究报告全文逐页平铺（按导出 PDF 页序）；均为单位级成果，本人排序第1。', fs=6.3, color=MUTED)], fs=6.3, color=MUTED)
open(os.path.join(OUT,'p03.xml'),'w',encoding='utf-8').write(wrap_slide(s,'pYc'))

# ---------------- P4 ----------------
s = header('运维 AI 先锋队接口人　把 AI 变成团队的生产力', 4)
s += shape_text(39.6, 94, 880.56, 14, [para('角色：需求归集 · 场景陪跑 · 培训领学 · 成果台账　｜　首批 17 名队员，覆盖一线运维、技术专业与运维管控', fs=7.8, color=MUTED, line=1.2)], fs=7.8, color=MUTED, line=1.2)
# photo
s += img(39.6, 114, 380, 380*1080/2398, 'p4_training.jpg')
s += shape_text(39.6, 288, 380, 13, [para('2026-10-26—27 ·《大模型智能体开发实战应用》集中培训：线下授课 + 实操演练（30 人）', fs=6.8, color=MUTED, line=1.2)], fs=6.8, color=MUTED, line=1.2)
s += shape_text(39.6, 306, 380, 14, [para('怎么干的：建机制、带队伍、抓场景、出成果', fs=9.6, bold=True, color=BLUE, line=1.2)], fs=9.6, bold=True, color=BLUE, line=1.2)
steps = [
    ('01 建机制', '任务清单 / 工作记录 / 工作总结 / 知识库统计 四表联动，任务全周期留痕。'),
    ('02 带队伍', '知识层 → 数据层 → 智能体层 → 综合应用，四类工具全部上机实操。'),
    ('03 抓场景', '工单、知识库、智能体等 5 个场景在跑；2 个应用关闭收口。'),
    ('04 出成果', '知识库 454 篇、累计访问 12,894 次、覆盖 405 人。'),
]
for i,(t,b) in enumerate(steps):
    y = 324 + i*42
    s += shape_text(39.6, y, 380, 38, [
        para([(t+'　', {'bold':True,'color':BLUE,'fs':8.4}), (b, {'fs':7.8})], fs=7.8, line=1.3),
    ], fs=7.8, line=1.3)
# right stats
stats = [
    ('454','篇','知识库页面',''),
    ('12,894','次','累计访问',''),
    ('405','人','覆盖人数',''),
    ('379.6','人天','累计投入','等效传统开发 870.0 人天（×2.3）'),
    ('21','项','AI 任务','241 条工作记录 / 40 条总结 / 12 条统计'),
    ('5+2','','场景在跑 / 应用关闭','5 个场景在跑 · 2 个应用关闭收口'),
]
for i,(num,unit,lab,sub) in enumerate(stats):
    col=i%3; row=i//3
    x=434 + col*162; y=114 + row*130
    s += card(x, y, 154, 120)
    paras=[para([(num,{'fs':19,'bold':True,'color':BLUE}), (unit,{'fs':8,'bold':True,'color':BLUE})], fs=19, bold=True, color=BLUE, line=1.0),
           para(lab, fs=8.0, bold=True, color=BODY, line=1.2)]
    if sub: paras.append(para(sub, fs=6.6, color=MUTED, line=1.2))
    s += shape_text(x+9, y+10, 136, 102, paras, fs=8, line=1.2)
# right bottom callout
s += card(434, 384, 486, 108, fill=LIGHTBLUE, border=None)
s += shape_text(446, 392, 464, 94, [
    para('群里的 102 天，也是成绩的一部分', fs=10.2, bold=True, color=BLUE, line=1.2),
    para('13 位同事主动发言 · 102 天持续推进 · 342 条群消息 · 55 张实操截图', fs=8.3, color=BODY, line=1.35),
    para('Q3 完成 2 个 AI 应用，为运维增加 0.2 个绩效点；综保单身公寓知识问答、应急培训数字员工 2 个应用关闭收口。', fs=7.8, color=BODY, line=1.35),
    para('方法沉淀：四层能力递进培养、四类工具上机实操、以任务台账驱动落地。', fs=7.8, color=BODY, line=1.35),
], fs=8, line=1.35)
s += shape_text(39.6, 494, 880.56, 12, [para('数据来源：《2027年重点工作计划》2026年工作回顾（知识库与投入为阶段口径）。', fs=6.3, color=MUTED)], fs=6.3, color=MUTED)
open(os.path.join(OUT,'p04.xml'),'w',encoding='utf-8').write(wrap_slide(s,'pYz'))

# ---------------- P5 ----------------
s = header('AI 产出了什么　四个正在用的真实产出', 5)
cols = [
    dict(tag='技能｜日常工具', name='可编辑图生成', desc='一句话生成可编辑 SVG 画板：组织架构、时间线、流程图，节点、连线、配色都能改；应用市场 333 次添加，最新 v1.0.5。', img='p5_skill_long.jpg', iw=194, ih=194*1056/860, bottom='示例：2 张可编辑画板（组织架构图 / 产品时间线）', extra='应用市场：333 次添加 · v1.0.5 · 2026.09.16 更新'),
    dict(tag='AI 应用｜专业工具', name='数据预测工作台', desc='读取飞书表格或上传数据，自动选择最优模型预测年底运营指标；示例：预测期末值 4、期末累积值 713，历史 113 天 / 预测 53 天。', img='p5_predict_long.jpg', iw=159, ih=159*1447/820, bottom='示例：预测期末值 4 · 期末累积值 713', extra='自动选择阻尼趋势（增长放缓）· 95% 置信区间'),
    dict(tag='AI 应用｜专项分析', name='运维 AI 人天核算', desc='四本账合计 379.6 人天，等效传统开发 870.0 人天（×2.3）；应用开发 210.7、学习实践 121.1、协同治理 33.1、平台运维 14.7。', img='p5_humandays_long.jpg', iw=154, ih=154*1495/820, bottom='台账留痕 80.4 人天，占四本账 21%', extra='高频参与 6 人 · 60 人周 · 人均 54.2 人天'),
    dict(tag='AI 应用｜互动学习', name='算法图解', desc='《算法图解》互动学习课堂：13 章 · 49 个可交互实验 · 15 个书外扩展；二分查找、背包 DP 等随点随玩，还能检查掌握情况。', img='p5_algo_long.jpg', iw=141, ih=141*1625/820, bottom='13 章 · 49 个可交互实验 · 15 个书外扩展', extra='离线可用 · 0 外部依赖 · 支持掌握检查'),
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
s += shape_text(39.6, 494, 880.56, 12, [para('四个产出均为本人参与搭建、正在使用或已上架的真实工具；长截图为多屏视图合并，界面来自本人账号实际操作。', fs=6.3, color=MUTED)], fs=6.3, color=MUTED)
open(os.path.join(OUT,'p05.xml'),'w',encoding='utf-8').write(wrap_slide(s,'pYY'))

# ---------------- P6 ----------------
s = header('岗位理解　把规划与架构要求落进项目', 6)
s += shape_text(39.6, 93, 880.56, 13, [para('依据：《信息管理部技术评审管理办法》（2026-11-30 施行）· 2027 年工作研讨会大纲 · 2026-12-23 AI 研讨纪要', fs=7.2, color=MUTED, line=1.2)], fs=7.2, color=MUTED, line=1.2)
# left cards
left_cards = [
    ('01', '关口｜先评审后实施，一链到底', '立项、重大变更、设备需求、实施方案、试运行、终验全链评审；500万元及以上、核心及重要自研项目，评审组长由主管部领导或其指定的技术办高级经理级领导担任。领域评审前置：领域评审未通过不得提请技术办评审，技术办对领域评审有审查权、可要求补充或退回。'),
    ('02', '标准｜把一次判断沉淀为可复用的尺子', '结论只有三种：通过 / 不通过 / 取消。配套《技术评审作业指导书》《项目评审材料清单》作为评审依据；技术办负责技术标准、架构要求、评审要点的解释与更新。'),
    ('03', '闭环｜整改、重评、抽查形成回路', '整改原则上 5 个工作日内完成并复核；重大变更重评；年度抽查以重大偏离为线索，可责令整改或停工。退回要给理由，结论要可追溯。'),
]
ys=[108, 240, 372]; hs=[124, 124, 120]
for (num,title,body),y,h in zip(left_cards,ys,hs):
    s += card(39.6, y, 424, h)
    s += shape_text(50, y+7, 400, 18, [para([(num+'　',{'fs':11,'bold':True,'color':BLUE}), (title,{'fs':10.2,'bold':True,'color':BLUE})], fs=10.2, bold=True, color=BLUE, line=1.2)], fs=10.2, bold=True, color=BLUE, line=1.2)
    s += shape_text(50, y+28, 404, h-34, [para(body, fs=7.8, color=BODY, line=1.38)], fs=7.8, line=1.38)
# right heading
s += shape_text(479, 108, 434, 16, [para('2027 三个落点：衔接 · 准入 · 持续', fs=10.4, bold=True, color=BLUE, line=1.2)], fs=10.4, bold=True, color=BLUE, line=1.2)
right_cards = [
    ('衔接｜一季度完成在建项目需求与能力供给梳理', '技术办协调规划与架构要求；项目负责人对项目效果负责，公共团队对承诺提供的能力负责。我的抓手：需求预审清单加一列「可复用公共能力与资产」，把重复建设挡在评审前。'),
    ('准入｜AI 应用与资产统一登记、分类分级', '1,029 个 AI 场景需要收敛；妙搭应用、智能体、模型、工具统一登记和关联管理。按业务影响、数据敏感程度、执行权限分级；接入生产核实条件、发布前过安全测评，上线审核「三件合一」。'),
    ('持续｜架构遵从性检查 + 运营评价与退出', '架构指导与遵从性检查嵌入需求、方案、建设、运行全过程；平台、模型、知识、工具与智能体定期复核，决定继续投入 / 优化 / 合并 / 退出。算力与 Token 运营——12月23日 AI 研讨会本人领回待办。'),
]
ys2=[126, 250, 378]; hs2=[116, 120, 114]
for (title,body),y,h in zip(right_cards,ys2,hs2):
    s += card(479, y, 441.5, h)
    s += shape_text(490, y+7, 420, 16, [para(title, fs=9.6, bold=True, color=BLUE, line=1.2)], fs=9.6, bold=True, color=BLUE, line=1.2)
    s += shape_text(490, y+27, 420, h-33, [para(body, fs=7.7, color=BODY, line=1.36)], fs=7.7, line=1.36)
open(os.path.join(OUT,'p06.xml'),'w',encoding='utf-8').write(wrap_slide(s))

# ---------------- P7 ----------------
s = header('本人匹配　从「能干活」到「能签字」', 7)
s += shape_text(39.6, 93, 880.56, 13, [para('盖洛普 CliftonStrengths 前五（2020-07）＋ 23 年信息技术条线实战 ＋ 评审两侧的经历', fs=7.4, color=MUTED, line=1.2)], fs=7.4, color=MUTED, line=1.2)
# left gallup
s += shape_text(39.6, 108, 405, 16, [para('盖洛普前五 → 岗位用法', fs=10.4, bold=True, color=BLUE, line=1.2)], fs=10.4, bold=True, color=BLUE, line=1.2)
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
    s += shape_text(48, y+6, 34, 34, [para(num, fs=15, bold=True, color=BLUE, align='center', line=1.0)], fs=15, bold=True, color=BLUE, align='center', line=1.0)
    s += shape_text(86, y+5, 348, 50, [
        para([(name, {'fs':11.5,'bold':True,'color':BODY}), ('　'+domain, {'fs':7.0,'color':MUTED})], fs=11.5, line=1.15),
        para(txt, fs=7.9, color=BODY, line=1.25),
    ], fs=7.9, line=1.25)
s += shape_text(39.6, 468, 405, 12, [para('来源：Meng-Fanchun-SF_TOP_5.pdf（CliftonStrengths 评估报告，2020-07-30）。', fs=6.2, color=MUTED, line=1.2)], fs=6.2, color=MUTED, line=1.2)
# right hard evidence
s += shape_text(458, 108, 462, 16, [para('硬证据：项目 · 研究 · 评审 · 认证', fs=10.4, bold=True, color=BLUE, line=1.2)], fs=10.4, bold=True, color=BLUE, line=1.2)
cards7 = [
    ('评审身份', '运维领域技术评审评委 / RAC 评审委员 / 部五小创新评委 / 集采 AI 储备供应商评审成员；评审桌的两边我都坐过。'),
    ('项目与业绩', '23 年条线；枢纽运行 IT 一期 2,725 万元、45 人、排序第2；数据存储扩容 / 存储应急项目经理；灾备咨询、IT 灾备建设咨询；中航 AI+ 平台。'),
    ('研究与认证', '4 份单位级研究（灾备指引、KMS、LLM 平台部署、AI 算力规划）；PMP、TOGAF 9、ITIL v3、Oracle OCP、阿里云 ACP、Udacity 数据 / ML / 数据科学 3 门。'),
    ('资质与绩效', '2023 年通过资深级专业技术岗位资质评审；近三年绩效连续 A（2023—2025）；2026 年算力费用实际 615.6 万元、表内节约 563.1 万元。'),
]
for i,(t,b) in enumerate(cards7):
    col=i%2; row=i//2
    x=458+col*238; y=124+row*102
    s += card(x, y, 226, 94, topbar=False)
    s += shape_text(x+8, y+5, 210, 86, [
        para(t, fs=9.0, bold=True, color=BLUE, line=1.2),
        para(b, fs=7.0, color=BODY, line=1.3),
    ], fs=7.0, line=1.3)
# short board card
s += card(458, 338, 462, 152, fill=LIGHTBLUE, border=None)
s += shape_text(470, 344, 438, 142, [
    para('短板与补法（不回避）', fs=9.8, bold=True, color=BLUE, line=1.2),
    para([('不在管控部门任职 → ', {'bold':True,'color':BLUE}), ('用 1 个季度适应口径、文书与流程，先把《作业指导书》《材料清单》吃透。', {})], fs=7.6, line=1.3),
    para([('视角偏生产侧 → ', {'bold':True,'color':BLUE}), ('用机制约束自己：预审五问、架构遵从检查表，避免只从实现角度看方案。', {})], fs=7.6, line=1.3),
    para([('体系化撰写不足 → ', {'bold':True,'color':BLUE}), ('把实践总结沉淀为要点库、检查表、案例集，接受评审与复用检验。', {})], fs=7.6, line=1.3),
    para('SFIA 能力自评：安全、信任与治理 2.25→3.75；生态协作与客户互动 2.50→4.00；产品思维与价值交付 2.80→4.20（《2027 年工作思路》）。', fs=7.1, color=MUTED, line=1.3),
], fs=7.4, line=1.3)
open(os.path.join(OUT,'p07.xml'),'w',encoding='utf-8').write(wrap_slide(s))

# ---------------- P8 ----------------
s = header('工作思路　学—沉—萃—落：把个人经验变成组织能力', 8)
s += shape_text(39.6, 93, 880.56, 13, [para('方法：学框架 → 沉案例 → AI 萃取 → 嵌流程　｜　四象限：横轴 当期价值，纵轴 沉淀潜力', fs=7.4, color=MUTED, line=1.2)], fs=7.4, color=MUTED, line=1.2)
left8 = [
    ('01','学框架 · 对标准','深入请教学习各领域框架及规范知识：TOGAF、ITIL 4、DAMA-DMBOK、数据安全与 AI 治理规范；向领域专家请教，建立《领域框架与规范知识地图》。','第一年：3 个领域知识地图 · 5 位专家访谈 · 1 套现行规范清单'),
    ('02','沉案例 · 出隐性','积累深化输出隐性知识：把评审判断、故障经验、关键决策写成「情境—判断—证据—边界」；评审复盘、案例集、要点库。','第一年：每月 2 篇评审复盘 · 每季 1 册案例集 · 100 张评审要点卡'),
    ('03','AI 萃取 · 建资产','AI 加速推动领域知识萃取：访谈转写 → 要点抽取 → 归类入框架 → 生成知识卡片；用 RAG 把规范、案例变成可查询的问答。','第一年：1 个 AI 萃取试点 · 100 张知识卡片 · 引用可追溯到条款'),
    ('04','嵌流程 · 提效率','规范实施落地效率：把规范转成预审五问、三件合一、架构遵从检查表；嵌入评审流程，让规范可执行、可检查、可复核。','第一年：五问预审覆盖 100% · 三件合一上线 · 重复问题率下降'),
]
for i,(num,title,body,metric) in enumerate(left8):
    y = 108 + i*97
    s += card(39.6, y, 430, 88)
    s += shape_text(50, y+6, 408, 18, [para([(num+'　',{'fs':11,'bold':True,'color':BLUE}), (title,{'fs':10.2,'bold':True,'color':BLUE})], fs=10.2, bold=True, color=BLUE, line=1.2)], fs=10.2, bold=True, color=BLUE, line=1.2)
    s += shape_text(50, y+25, 410, 38, [para(body, fs=7.4, color=BODY, line=1.3)], fs=7.4, line=1.3)
    s += shape_text(50, y+63, 410, 14, [para(metric, fs=6.9, color=MUTED, line=1.2)], fs=6.9, color=MUTED, line=1.2)
# quadrant
qx,qy,qw,qh = 486,112,434,352
s += card(qx,qy,qw,qh, fill=LIGHT, border=BORDER, topbar=False)
# highlight top-right quadrant
s += rect(qx+qw/2, qy, qw/2, qh/2, 'rgba(232, 240, 254, 1)')
# axes
s += line(qx+qw/2, qy+8, qx+qw/2, qy+qh-8, color='rgba(180, 193, 208, 1)', width=0.8)
s += line(qx+8, qy+qh/2, qx+qw-8, qy+qh/2, color='rgba(180, 193, 208, 1)', width=0.8)
s += shape_text(qx+10, qy+4, 300, 12, [para('↑ 沉淀潜力（跨年可复用）', fs=7.0, color=MUTED, line=1.2)], fs=7.0, color=MUTED, line=1.2)
s += shape_text(qx+40, qy+qh-18, 380, 13, [para('当期部门价值（今年能兑现）→', fs=7.0, color=MUTED, align='right', line=1.2)], fs=7.0, color=MUTED, align='right', line=1.2)
# four points
pts = [
    ('01', 535, 380, '学框架·对标准', '3 个领域知识地图', BLUE),
    ('02', 548, 195, '沉案例·出隐性', '案例集 · 要点卡', BLUE),
    ('03', 785, 162, 'AI 萃取·建资产', 'AI 试点 · 知识卡片', BLUE),
    ('04', 760, 392, '嵌流程·提效率', '五问预审 · 三件合一', BLUE),
]
for num,px,py,title,sub,col in pts:
    s += rect(px-9, py-9, 18, 18, col, typ='ellipse')
    s += shape_text(px-9, py-7.2, 18, 14, [para(num, fs=7.2, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0)], fs=7.2, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0)
    s += shape_text(px+14, py-12, 130, 30, [
        para(title, fs=9.2, bold=True, color=BODY, line=1.15),
        para(sub, fs=6.9, color=MUTED, line=1.2),
    ], fs=9.2, line=1.15)
s += shape_text(qx+280, qy+10, 140, 12, [para('优先杠杆', fs=7.2, bold=True, color=BLUE, align='right', line=1.2)], fs=7.2, bold=True, color=BLUE, align='right', line=1.2)
s += shape_text(39.6, 490, 880.56, 14, [para('先「落」出成效、再「沉」成资产：第一年把五问预审、三件合一、案例卡、AI 萃取试点做成惯例。', fs=8.4, bold=True, color=BLUE, line=1.2)], fs=8.4, bold=True, color=BLUE, line=1.2)
open(os.path.join(OUT,'p08.xml'),'w',encoding='utf-8').write(wrap_slide(s))

# ---------------- P9 ----------------
s = header('结语　把判断前移，把标准留下', 9)
s += shape_text(150, 125, 660, 50, [para('行远自迩　登高自卑', fs=33, bold=True, color=BLUE, align='center', line=1.2)], fs=33, bold=True, color=BLUE, align='center', line=1.2)
s += shape_text(150, 180, 660, 16, [para('——《礼记·中庸》第十五章　行远必自迩，登高必自卑', fs=9.4, color=MUTED, align='center', line=1.2)], fs=9.4, color=MUTED, align='center', line=1.2)
# two cards
s += card(89.6, 222, 370, 150)
s += shape_text(101, 230, 348, 136, [
    para('2026｜把地基打稳', fs=12.5, bold=True, color=BLUE, line=1.2),
    para('算力铺底、台账留痕、知识库与工具链成型；从存储运维到 AI 平台，解决「有没有」。', fs=9.2, color=BODY, line=1.4),
], fs=9.2, line=1.4)
s += card(499.6, 222, 370, 150)
s += shape_text(511, 230, 348, 136, [
    para('2027｜把路走远', fs=12.5, bold=True, color=BLUE, line=1.2),
    para('评审守关口、标准立尺子、知识沉下来；把规划与架构要求落进项目，回答「用得好不好」。', fs=9.2, color=BODY, line=1.4),
], fs=9.2, line=1.4)
s += shape_text(150, 390, 660, 34, [para('学得深　沉得下　萃得快　落得实', fs=20, bold=True, color=BLUE, align='center', line=1.2)], fs=20, bold=True, color=BLUE, align='center', line=1.2)
s += shape_text(150, 432, 660, 16, [para('把一个人的经验，变成组织可复用的标准。', fs=10.2, color=MUTED, align='center', line=1.2)], fs=10.2, color=MUTED, align='center', line=1.2)
s += shape_text(300, 466, 360, 28, [
    para('技术管理办公室 信息技术序列高级岗位', fs=8.4, color=MUTED, align='center', line=1.2),
    para('孟繁春　2026.12', fs=11.0, bold=True, color=BODY, align='center', line=1.2),
], fs=8.4, color=MUTED, align='center', line=1.2)
open(os.path.join(OUT,'p09.xml'),'w',encoding='utf-8').write(wrap_slide(s))

print('generated', sorted(os.listdir(OUT)))
