# -*- coding: utf-8 -*-
import os, re, html, importlib.util
BASE=r'C:\dsh\dw-plugin\lark-work'
spec=importlib.util.spec_from_file_location('bs', os.path.join(BASE,'build_slides.py'))
mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
header, shape_text, card, rect, line, wrap_slide, para = mod.header, mod.shape_text, mod.card, mod.rect, mod.line, mod.wrap_slide, mod.para
BLUE, BODY, MUTED, LIGHT, BORDER, LIGHTBLUE = mod.BLUE, mod.BODY, mod.MUTED, mod.LIGHT, mod.BORDER, mod.LIGHTBLUE

def tag(text, fs=9):
    color='rgba(31, 78, 121, 1)'
    return ('<shape width="102.96" height="16" topLeftX="817.2" topLeftY="47" type="text">'
            '<content verticalAlign="top" fontSize="%s" fontFamily="Microsoft YaHei" color="%s" bold="true" italic="false" underline="false" strikethrough="false" lineSpacing="multiple:1.2" textAlign="right" defaultTabSize="36">'
            '<p textAlign="right" lineSpacing="multiple:1.2" defaultTabSize="36"><span color="%s" fontSize="%s" fontFamily="Microsoft YaHei" bold="true" italic="false" strikethrough="false" underline="false">%s</span></p></content></shape>') % (fs,color,color,fs,html.escape(text,quote=False))

def build_all():
    pages={}
    # ---------- P6 ----------
    s = header('岗位理解　把规划与架构要求落进项目', 6)
    s += shape_text(39.6, 100, 424, 16, [para('是什么：岗位职责（技术评审管理办法）', fs=10.6, bold=True, color=BLUE, line=1.2)], fs=10.6, bold=True, color=BLUE, line=1.2)
    s += shape_text(479, 100, 441.5, 16, [para('怎么干：三个落点（2027年工作研讨会大纲、12月23日AI研讨纪要）', fs=10.6, bold=True, color=BLUE, line=1.2)], fs=10.6, bold=True, color=BLUE, line=1.2)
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
    ys=[122, 248, 374]; hs=[118, 118, 112]
    for (num,t,ps),y,h in zip(left_rows,ys,hs):
        s += card(39.6, y, 424, h)
        s += shape_text(49, y+6, 405, 16, [para([(num+'　',{'fs':11,'bold':True,'color':BLUE}), (t,{'fs':10.2,'bold':True,'color':BLUE})], fs=10.2, bold=True, color=BLUE, line=1.2)], fs=10.2, bold=True, color=BLUE, line=1.2)
        s += shape_text(49, y+25, 406, h-29, [para(x, fs=8.0, color=BODY, line=1.3) for x in ps], fs=8.0, line=1.3)
    for (num,t,ps),y,h in zip(right_rows,ys,hs):
        s += card(479, y, 441.5, h)
        s += shape_text(489, y+6, 422, 16, [para([(num+'　',{'fs':11,'bold':True,'color':BLUE}), (t,{'fs':9.9,'bold':True,'color':BLUE})], fs=9.9, bold=True, color=BLUE, line=1.2)], fs=9.9, bold=True, color=BLUE, line=1.2)
        s += shape_text(489, y+25, 422, h-29, [para(x, fs=7.9, color=BODY, line=1.3) for x in ps], fs=7.9, line=1.3)
    pages['p06']=s

    # ---------- P7 ----------
    s = header('能力匹配　从运维岗位到技术办评审与技术管控岗位', 7)
    s += shape_text(39.6, 93, 880.56, 14, [para('从具体工作到技术管控，从本领域到全面支撑', fs=9.2, bold=True, color=BLUE, line=1.2)], fs=9.2, bold=True, color=BLUE, line=1.2)
    s += shape_text(39.6, 112, 405, 16, [para('个人特质｜盖洛普优势测评', fs=10.8, bold=True, color=BLUE, line=1.2)], fs=10.8, bold=True, color=BLUE, line=1.2)
    s += shape_text(39.6, 130, 405, 44, [para('盖洛普CliftonStrengths测评（2020-07）显示：学习、分析居前两位，交往、责任、自信依次位列第3—5位。它们是我的自然倾向，也是我在新岗位上持续学习、与人协作的基础。', fs=8.2, color=BODY, line=1.3)], fs=8.2, line=1.3)
    gallup = [
        ('01','学习','战略思维','求知欲强，享受学习过程，持续输入新知识。'),
        ('02','分析','战略思维','喜欢追根究底，用事实、数据和逻辑看问题。'),
        ('03','交往','关系建立','重视亲密关系，愿意与伙伴共同达成目标。'),
        ('04','责任','执行力','言而有信，承诺的事会跟踪到底。'),
        ('05','自信','影响力','内心有准则，对自己的判断和能力有信心。'),
    ]
    for i,(num,name,domain,txt) in enumerate(gallup):
        y = 178 + i*62
        s += card(39.6, y, 405, 56, topbar=False)
        s += shape_text(48, y+5, 34, 46, [para(num, fs=14.5, bold=True, color=BLUE, align='center', line=1.0)], fs=14.5, bold=True, color=BLUE, align='center', line=1.0, valign='middle')
        s += shape_text(86, y+4, 348, 48, [
            para([(name, {'fs':11.5,'bold':True,'color':BODY}), ('　'+domain, {'fs':7.2,'color':MUTED})], fs=11.5, line=1.15),
            para(txt, fs=8.2, color=BODY, line=1.28),
        ], fs=8.2, line=1.28, valign='middle')
    s += shape_text(458, 112, 462, 16, [para('岗位价值｜从评审与技术管控角度看', fs=10.8, bold=True, color=BLUE, line=1.2)], fs=10.8, bold=True, color=BLUE, line=1.2)
    s += shape_text(458, 130, 462, 44, [para('对照评审与技术管控岗位：对项目的了解程度、研究的认真程度、资质与绩效，是我能带来的四个价值；对不熟悉的领域，我保持学习心态，先学后评、边干边学。', fs=8.2, color=BODY, line=1.3)], fs=8.2, line=1.3)
    cards7 = [
        ('对项目的了解程度', '23年信息技术条线；做过项目经理也做过组员，懂项目全周期与落地难点。'),
        ('研究的认真程度', '4份单位级研究（AI算力规划、知识管理、大模型平台部署、灾备设计指引）；能把研究结论转成评审要点。'),
        ('资质', '2023年通过资深级专业技术岗位资质评审；RAC、领域技术评审、五小创新、集采AI储备供应商评审专家库成员。'),
        ('绩效', '近三年绩效连续A（2023—2025）；2026年推进AI+平台算力优化，原计划1,207.6万元→实际615.6万元，降幅49%。'),
    ]
    for i,(t,b) in enumerate(cards7):
        col=i%2; row=i//2
        x=458+col*238; y=178+row*124
        s += card(x, y, 226, 112, topbar=False)
        s += shape_text(x+9, y+7, 208, 98, [
            para(t, fs=9.6, bold=True, color=BLUE, line=1.2),
            para(b, fs=7.9, color=BODY, line=1.3),
        ], fs=7.9, line=1.3, valign='middle')
    s += shape_text(458, 436, 462, 52, [para('把生产一线的经验，转化为技术标准的沉淀；对不熟悉的领域，保持学习心态，先学后评、边干边学。', fs=9.2, bold=True, color=BLUE, line=1.3)], fs=9.2, bold=True, color=BLUE, line=1.3)
    pages['p07']=s

    # ---------- P8 ----------
    s = header('工作思路　学·沉·萃·落：把个人经验变成组织资产', 8)
    s += shape_text(39.6, 93, 880.56, 14, [para('方法：学框架 → 沉案例 → 萃知识 → 嵌流程　｜　先落出成绩、再沉淀资产', fs=9.2, bold=True, color=BLUE, line=1.2)], fs=9.2, bold=True, color=BLUE, line=1.2)
    left8 = [
        ('01','学框架 · 对标准', ['· 学框架：TOGAF、ITIL 4、DAMA-DMBOK', '· 学规范：数据安全、AI治理等现行制度', '· 向专家请教，梳理领域知识地图'], '效果：评审有共同语言，依据可追溯'),
        ('02','沉案例 · 出隐性', ['· 评审复盘：记录「判断—证据—边界」', '· 案例集、要点库：把经验写下来', '· 关键决策留痕，可查可复用'], '效果：经验可复用，判断有依据'),
        ('03','萃知识 · 建资产', ['· 访谈转写、要点抽取、归类入框架', '· 生成知识卡片，用RAG做问答', '· 引用可追溯，重要结论双人复核'], '效果：知识可检索、可沉淀、可复用'),
        ('04','嵌流程 · 提效率', ['· 预审五问、三件合一、架构遵从检查表', '· 嵌入评审流程，形成台账闭环', '· 用一次通过率、重复问题率检验'], '效果：规范可执行，评审提效率'),
    ]
    for i,(num,title,lines_,effect) in enumerate(left8):
        y = 110 + i*96
        s += card(39.6, y, 430, 88)
        s += shape_text(50, y+5, 408, 17, [para([(num+'　',{'fs':11,'bold':True,'color':BLUE}), (title,{'fs':10.2,'bold':True,'color':BLUE})], fs=10.2, bold=True, color=BLUE, line=1.2)], fs=10.2, bold=True, color=BLUE, line=1.2)
        s += shape_text(50, y+22, 410, 40, [para(x, fs=7.4, color=BODY, line=1.28) for x in lines_], fs=7.4, line=1.28)
        s += shape_text(50, y+66, 410, 14, [para(effect, fs=7.3, bold=True, color=BLUE, line=1.2)], fs=7.3, bold=True, color=BLUE, line=1.2)
    # quadrant
    qx,qy,qw,qh = 486,112,434,374
    s += card(qx,qy,qw,qh, fill=LIGHT, border=BORDER, topbar=False)
    # four quadrant fills with clearer contrast
    s += rect(qx+1, qy+1, qw/2-1, qh/2-1, 'rgba(236, 244, 253, 1)')
    s += rect(qx+qw/2, qy+1, qw/2-1, qh/2-1, 'rgba(216, 232, 251, 1)')
    s += rect(qx+1, qy+qh/2, qw/2-1, qh/2-1, 'rgba(250, 251, 253, 1)')
    s += rect(qx+qw/2, qy+qh/2, qw/2-1, qh/2-1, 'rgba(236, 244, 253, 1)')
    s += line(qx+qw/2, qy+2, qx+qw/2, qy+qh-2, color='rgba(120, 140, 165, 1)', width=1.4)
    s += line(qx+2, qy+qh/2, qx+qw-2, qy+qh/2, color='rgba(120, 140, 165, 1)', width=1.4)
    # quadrant names + axis labels
    s += shape_text(qx+10, qy+4, 300, 13, [para('↑ 沉淀潜力（跨年可复用）', fs=7.4, color=MUTED, line=1.2)], fs=7.4, color=MUTED, line=1.2)
    s += shape_text(qx+30, qy+qh-17, 394, 13, [para('当期部门价值（今年能兑现）→', fs=7.4, color=MUTED, align='right', line=1.2)], fs=7.4, color=MUTED, align='right', line=1.2)
    s += shape_text(qx+12, qy+24, 150, 13, [para('长期资产区', fs=7.8, bold=True, color=MUTED, line=1.2)], fs=7.8, bold=True, color=MUTED, line=1.2)
    s += shape_text(qx+qw-112, qy+24, 100, 13, [para('优先杠杆区', fs=7.8, bold=True, color=BLUE, align='right', line=1.2)], fs=7.8, bold=True, color=BLUE, align='right', line=1.2)
    s += shape_text(qx+12, qy+qh/2+20, 150, 13, [para('基础投入区', fs=7.8, bold=True, color=MUTED, line=1.2)], fs=7.8, bold=True, color=MUTED, line=1.2)
    s += shape_text(qx+qw-112, qy+qh/2+20, 100, 13, [para('当期见效区', fs=7.8, bold=True, color=MUTED, align='right', line=1.2)], fs=7.8, bold=True, color=MUTED, align='right', line=1.2)
    # points centred in each quadrant; 03 is higher (priority)
    pts = [
        ('01', qx+28, qy+qh/2+55, '学框架·对标准', '先学框架，再对标准', False),
        ('02', qx+28, qy+62, '沉案例·出隐性', '把经验写下来', False),
        ('03', qx+qw/2+26, qy+40, '萃知识·建资产', '让知识可检索', True),
        ('04', qx+qw/2+26, qy+qh/2+55, '嵌流程·提效率', '把规范嵌进流程', False),
    ]
    for num, px, py, title, summ, hi in pts:
        s += rect(px, py, 22, 22, BLUE, typ='ellipse')
        s += shape_text(px, py+2, 22, 16, [para(num, fs=8.0, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0)], fs=8.0, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0)
        s += shape_text(px+30, py-5, 160, 50, [
            para(title, fs=10.2, bold=True, color=BODY, line=1.15),
            para(summ, fs=8.2, color=BODY, line=1.25),
        ], fs=8.2, line=1.25)
    pages['p08']=s

    # ---------- P9 ----------
    s = header('结语', 9)
    s += shape_text(150, 150, 660, 52, [para('行远自迩，登高自卑', fs=34, bold=True, color=BLUE, align='center', line=1.2)], fs=34, bold=True, color=BLUE, align='center', line=1.2)
    s += shape_text(150, 206, 660, 16, [para('——《礼记·中庸》第十五章　行远必自迩，登高必自卑', fs=9.6, color=MUTED, align='center', line=1.2)], fs=9.6, color=MUTED, align='center', line=1.2)
    s += shape_text(150, 300, 660, 70, [para('谢谢', fs=44, bold=True, color=BLUE, align='center', line=1.2)], fs=44, bold=True, color=BLUE, align='center', line=1.2)
    pages['p09']=s
    return pages

pages=build_all()
for name,inner in pages.items():
    tagtext='第三块｜岗位与思路'
    v3='<slide xmlns="https://www.larkoffice.com/sml/2.0"><style><fill><fillColor color="rgba(255, 255, 255, 1)"/></fill></style><data>'+tag(tagtext,9)+inner+'</data></slide>'
    open(os.path.join(BASE,'pages_v3',name+'.xml'),'w',encoding='utf-8').write(v3)
    # big version: scale fonts 1.25, tag 10.8
    big=re.sub(r'fontSize="([0-9.]+)"', lambda m: 'fontSize="%s"' % (('%.2f'%(float(m.group(1))*1.25)).rstrip('0').rstrip('.')), inner)
    vbig='<slide xmlns="https://www.larkoffice.com/sml/2.0"><style><fill><fillColor color="rgba(255, 255, 255, 1)"/></fill></style><data>'+tag(tagtext,10.8)+big+'</data></slide>'
    open(os.path.join(BASE,'pages_big',name+'.xml'),'w',encoding='utf-8').write(vbig)
    print(name,'v3+big written')
