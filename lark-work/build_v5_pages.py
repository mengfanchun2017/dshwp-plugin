# -*- coding: utf-8 -*-
import os, re, html, importlib.util
BASE=r'C:\dsh\dw-plugin\lark-work'
spec=importlib.util.spec_from_file_location('bs', os.path.join(BASE,'build_slides.py'))
mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
header, shape_text, card, rect, line, wrap_slide, para, img = mod.header, mod.shape_text, mod.card, mod.rect, mod.line, mod.wrap_slide, mod.para, mod.img
BLUE, BODY, MUTED, LIGHT, BORDER, LIGHTBLUE = mod.BLUE, mod.BODY, mod.MUTED, mod.LIGHT, mod.BORDER, mod.LIGHTBLUE

def tag(text, fs=9):
    color='rgba(31, 78, 121, 1)'
    return ('<shape width="102.96" height="16" topLeftX="817.2" topLeftY="47" type="text">'
            '<content verticalAlign="top" fontSize="%s" fontFamily="Microsoft YaHei" color="%s" bold="true" italic="false" underline="false" strikethrough="false" lineSpacing="multiple:1.2" textAlign="right" defaultTabSize="36">'
            '<p textAlign="right" lineSpacing="multiple:1.2" defaultTabSize="36"><span color="%s" fontSize="%s" fontFamily="Microsoft YaHei" bold="true" italic="false" strikethrough="false" underline="false">%s</span></p></content></shape>') % (fs,color,color,fs,html.escape(text,quote=False))

def img2(x,y,w,h,key):
    return f'<img src="@./lark-work/final-assets/{key}" width="{w}" height="{h}" topLeftX="{x}" topLeftY="{y}"/>'

def build():
    pages={}
    # P6
    s = header('岗位理解　把规划与架构要求落进项目', 6)
    s += shape_text(39.6, 100, 424, 16, [para('是什么：岗位职责（主要参考技术评审管理办法）', fs=10.4, bold=True, color=BLUE, line=1.2)], fs=10.4, bold=True, color=BLUE, line=1.2)
    s += shape_text(479, 100, 441.5, 16, [para('怎么干：三个落点（主要参考2027年工作研讨会材料）', fs=10.4, bold=True, color=BLUE, line=1.2)], fs=10.4, bold=True, color=BLUE, line=1.2)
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
    ys=[122,248,374]; hs=[118,118,112]
    for (num,t,ps),y,h in zip(left_rows,ys,hs):
        s += card(39.6, y, 424, h)
        s += shape_text(49, y+6, 405, 16, [para([(num+'　',{'fs':11,'bold':True,'color':BLUE}), (t,{'fs':10.2,'bold':True,'color':BLUE})], fs=10.2, bold=True, color=BLUE, line=1.2)], fs=10.2, bold=True, color=BLUE, line=1.2)
        s += shape_text(49, y+25, 406, h-29, [para(x, fs=8.0, color=BODY, line=1.3) for x in ps], fs=8.0, line=1.3)
    for (num,t,ps),y,h in zip(right_rows,ys,hs):
        s += card(479, y, 441.5, h)
        s += shape_text(489, y+6, 422, 16, [para([(num+'　',{'fs':11,'bold':True,'color':BLUE}), (t,{'fs':9.9,'bold':True,'color':BLUE})], fs=9.9, bold=True, color=BLUE, line=1.2)], fs=9.9, bold=True, color=BLUE, line=1.2)
        s += shape_text(489, y+25, 422, h-29, [para(x, fs=7.9, color=BODY, line=1.3) for x in ps], fs=7.9, line=1.3)
    pages['p06']=s

    # P7
    s = header('能力匹配', 7)
    s += shape_text(39.6, 93, 880.56, 14, [para('从具体工作到技术管控，从本领域到全面支撑', fs=9.2, bold=True, color=BLUE, line=1.2)], fs=9.2, bold=True, color=BLUE, line=1.2)
    s += shape_text(39.6, 111, 880.56, 34, [para([('学习与成长计划｜',{'bold':True,'color':BLUE}),('把生产一线的经验，转化为技术标准的沉淀；对不熟悉的领域，保持学习心态，先学后评、边干边学。工作之余，持续尝试AI Agent、3D打印等新工具，让兴趣成为学习的起点。',{})], fs=8.7, color=BODY, line=1.3)], fs=8.7, line=1.3)
    # left
    s += shape_text(39.6, 156, 292, 15, [para('个人特质｜盖洛普优势测评', fs=10.0, bold=True, color=BLUE, line=1.2)], fs=10.0, bold=True, color=BLUE, line=1.2)
    s += shape_text(39.6, 172, 292, 28, [para('盖洛普优势测评显示：学习、分析居前两位，交往、责任、自信依次位列第3—5位。', fs=7.8, color=BODY, line=1.25)], fs=7.8, line=1.25)
    gallup = [
        ('01','学习','战略思维','求知欲强，享受学习过程；愿意在陌生领域持续投入，把新知识弄懂、把新技能练熟。'),
        ('02','分析','战略思维','喜欢追根究底，遇事先问为什么；习惯用事实、数据和逻辑判断，把复杂问题拆清楚。'),
        ('03','交往','关系建立','重视亲密关系，愿意与伙伴共同达成目标；乐于倾听、分享和互相支持，容易建立信任。'),
        ('04','责任','执行力','言而有信，承诺的事会跟踪到底；对交给我的任务负责，尽力做到准确、可靠。'),
        ('05','自信','影响力','内心有准则，对自己的判断和能力有信心；面对新任务愿意承担、敢于表达观点。'),
    ]
    for i,(num,name,domain,txt) in enumerate(gallup):
        y = 204 + i*56
        s += card(39.6, y, 292, 53, topbar=False)
        s += shape_text(45, y+4, 26, 45, [para(num, fs=12.6, bold=True, color=BLUE, align='center', line=1.0)], fs=12.6, bold=True, color=BLUE, align='center', line=1.0, valign='middle')
        s += shape_text(72, y+3, 254, 47, [
            para([(name, {'fs':10.6,'bold':True,'color':BODY}), ('　'+domain, {'fs':6.8,'color':MUTED})], fs=10.6, line=1.1),
            para(txt, fs=7.1, color=BODY, line=1.22),
        ], fs=7.1, line=1.22, valign='middle')
    # right
    s += shape_text(346, 156, 574, 15, [para('我个人尝试｜把兴趣变成动手实践', fs=10.0, bold=True, color=BLUE, line=1.2)], fs=10.0, bold=True, color=BLUE, line=1.2)
    s += shape_text(346, 172, 574, 18, [para('工作之外的持续尝试：把新工具用起来，让兴趣成为学习的起点。', fs=7.8, color=MUTED, line=1.2)], fs=7.8, color=MUTED, line=1.2)
    # subcol A
    s += shape_text(346, 194, 276, 15, [para('AI Agent使用', fs=9.6, bold=True, color=BLUE, line=1.2)], fs=9.6, bold=True, color=BLUE, line=1.2)
    s += shape_text(346, 210, 276, 22, [para('Claude Code、DeepSeek Harness；关注token费用与用量。', fs=7.2, color=MUTED, line=1.25)], fs=7.2, color=MUTED, line=1.25)
    s += img2(346, 234, 276, 276*596/820, 'p7_ai_tokens.jpg')
    s += shape_text(346, 438, 276, 44, [para('图为DeepSeek开放平台与TokenPlus用量页；按实际费用与Token用量校准工具选择，也在用中学习Agent工具链。', fs=6.9, color=MUTED, line=1.3)], fs=6.9, color=MUTED, line=1.3)
    # subcol B
    s += shape_text(640, 194, 280, 15, [para('3D打印探索', fs=9.6, bold=True, color=BLUE, line=1.2)], fs=9.6, bold=True, color=BLUE, line=1.2)
    s += shape_text(640, 210, 280, 22, [para('拓竹A2L打印机：从建模、切片到打印，动手验证想法。', fs=7.2, color=MUTED, line=1.25)], fs=7.2, color=MUTED, line=1.25)
    s += img2(640, 234, 280, 280*461/820, 'p7_3dprinter.jpg')
    s += shape_text(640, 396, 280, 70, [para('拓竹A2L：从耗材、参数到成品，一步步把兴趣变成动手实践，也锻炼工程化思维。', fs=7.0, color=MUTED, line=1.3)], fs=7.0, color=MUTED, line=1.3)
    pages['p07']=s

    # P8
    s = header('工作思路　学·沉·萃·落：把个人经验变成组织资产', 8)
    # left quadrant card 40%
    qx,qy,qw,qh = 39.6,104,356,388
    s += card(qx,qy,qw,qh, fill=LIGHT, border=BORDER, topbar=False)
    gx,gy,gw,gh = qx, qy+18, qw, qh-64   # quadrant grid
    # fills
    s += rect(gx+1, gy+1, gw/2-1, gh/2-1, 'rgba(236, 244, 253, 1)')
    s += rect(gx+gw/2, gy+1, gw/2-1, gh/2-1, 'rgba(216, 232, 251, 1)')
    s += rect(gx+1, gy+gh/2, gw/2-1, gh/2-1, 'rgba(250, 251, 253, 1)')
    s += rect(gx+gw/2, gy+gh/2, gw/2-1, gh/2-1, 'rgba(236, 244, 253, 1)')
    s += line(gx+gw/2, gy+1, gx+gw/2, gy+gh-1, color='rgba(120, 140, 165, 1)', width=1.5)
    s += line(gx+1, gy+gh/2, gx+gw-1, gy+gh/2, color='rgba(120, 140, 165, 1)', width=1.5)
    # axis labels
    s += shape_text(qx+8, qy+3, 300, 13, [para('↑ 沉淀潜力（跨年可复用）', fs=8.6, bold=True, color=BLUE, line=1.2)], fs=8.6, bold=True, color=BLUE, line=1.2)
    s += shape_text(qx+110, gy+gh+2, 238, 13, [para('当期部门价值（今年能兑现）→', fs=8.6, bold=True, color=BLUE, align='right', line=1.2)], fs=8.6, bold=True, color=BLUE, align='right', line=1.2)
    # quadrant names
    s += shape_text(gx+8, gy+6, 130, 12, [para('长期资产区', fs=8.0, bold=True, color=MUTED, line=1.2)], fs=8.0, bold=True, color=MUTED, line=1.2)
    s += shape_text(gx+gw-108, gy+6, 100, 12, [para('优先杠杆区', fs=8.0, bold=True, color=BLUE, align='right', line=1.2)], fs=8.0, bold=True, color=BLUE, align='right', line=1.2)
    s += shape_text(gx+8, gy+gh/2+6, 130, 12, [para('基础投入区', fs=8.0, bold=True, color=MUTED, line=1.2)], fs=8.0, bold=True, color=MUTED, line=1.2)
    s += shape_text(gx+gw-108, gy+gh/2+6, 100, 12, [para('当期见效区', fs=7.4, bold=True, color=MUTED, align='right', line=1.2)], fs=7.4, bold=True, color=MUTED, align='right', line=1.2)
    # points aligned symmetric
    qcx_l = gx+gw/4; qcx_r = gx+gw*3/4
    qcy_t = gy+gh/4; qcy_b = gy+gh*3/4
    def dot_block(num, cx, cy, title, summ):
        bx = cx-74; by = cy-11
        out = rect(bx, by, 22, 22, BLUE, typ='ellipse')
        out += shape_text(bx, by, 22, 22, [para(num, fs=8.4, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0)], fs=8.4, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0, valign='middle')
        out += shape_text(bx+26, cy-21, 134, 42, [para(title, fs=10.2, bold=True, color=BODY, line=1.1), para(summ, fs=7.8, color=BODY, line=1.2)], fs=7.8, line=1.2, valign='middle')
        return out
    s += dot_block('01', qcx_l, qcy_b, '学框架·对标准', '先学框架，再对标准')
    s += dot_block('02', qcx_l, qcy_t, '沉案例·出隐性', '把经验写下来')
    s += dot_block('03', qcx_r, qcy_t, '萃知识·建资产', '让知识可检索')
    s += dot_block('04', qcx_r, qcy_b, '嵌流程·提效率', '把规范嵌进流程')
    # method line inside chart at bottom
    # right 60% four cards
    left8 = [
        ('01','学框架·对标准','学框架：TOGAF、ITIL 4、DAMA-DMBOK；学规范：数据安全、AI治理等现行制度；向领域专家请教，梳理领域知识地图、标准清单和常见误区。','效果：评审有共同语言，依据可追溯、口径一致。'),
        ('02','沉案例·出隐性','评审复盘记录「判断—证据—边界」；把典型案例、故障经验、关键决策整理成案例集、要点库；让个人经验可查、可复用。','效果：经验可复用，判断有依据。'),
        ('03','萃知识·建资产','访谈转写、要点抽取、归类入框架，生成知识卡片；用RAG把规范、案例变成可查询的问答；引用可追溯，重要结论双人复核。','效果：知识可检索、可沉淀、可复用。'),
        ('04','嵌流程·提效率','把规范转成预审五问、三件合一、架构遵从检查表；嵌入评审流程，形成台账闭环；以评审质量与返工情况检验。','效果：规范可执行，评审提效率。'),
    ]
    for i,(num,title,body,effect) in enumerate(left8):
        y = 104 + i*99
        s += card(410, y, 510, 91)
        s += shape_text(422, y+6, 486, 17, [para([(num+'　',{'fs':11.4,'bold':True,'color':BLUE}), (title,{'fs':11.0,'bold':True,'color':BLUE})], fs=11.0, bold=True, color=BLUE, line=1.2)], fs=11.0, bold=True, color=BLUE, line=1.2)
        s += shape_text(422, y+23, 486, 44, [para(body, fs=8.6, color=BODY, line=1.3)], fs=8.6, line=1.3)
        s += shape_text(422, y+68, 486, 16, [para(effect, fs=8.0, bold=True, color=BLUE, line=1.2)], fs=8.0, bold=True, color=BLUE, line=1.2)
    pages['p08']=s

    # P9 (open, airy closing; no title/tag/name)
    s = ''
    # subtle decorative background shapes
    s += rect(790, 40, 220, 220, 'rgba(243, 247, 252, 1)', typ='ellipse')
    s += rect(30, 430, 160, 160, 'rgba(247, 249, 252, 1)', typ='ellipse')
    s += shape_text(140, 160, 680, 96, [para('谢谢', fs=64, bold=True, color=BLUE, align='center', line=1.15)], fs=64, bold=True, color=BLUE, align='center', line=1.15)
    s += shape_text(140, 266, 680, 26, [para('汇报完毕', fs=15.0, color=MUTED, align='center', line=1.2)], fs=15.0, color=MUTED, align='center', line=1.2)
    s += rect(449.5, 310, 60, 1.4, BLUE)
    s += shape_text(140, 328, 680, 28, [para('行远自迩，登高自卑', fs=18.0, color=MUTED, align='center', line=1.2)], fs=18.0, color=MUTED, align='center', line=1.2)
    s += shape_text(813.6,513.36,106.56,18,[para('09 / 09', fs=8.5, color=MUTED, align='right', line=1.2)], fs=8.5, color=MUTED, align='right', line=1.2)
    pages['p09']=s
    return pages

pages=build()
for name,inner in pages.items():
    if name=='p09':
        note='<note><content autoFit="normal-auto-fit" textType="body"><p>出处：《礼记·中庸》第十五章：行远必自迩，登高自卑。</p></content></note>'
    else:
        note=''
    tagtext='03'
    if name=='p09':
        v3='<slide xmlns="https://www.larkoffice.com/sml/2.0"><style><fill><fillColor color="rgba(255, 255, 255, 1)"/></fill></style><data>'+inner+'</data>'+note+'</slide>'
    else:
        v3='<slide xmlns="https://www.larkoffice.com/sml/2.0"><style><fill><fillColor color="rgba(255, 255, 255, 1)"/></fill></style><data>'+tag(tagtext,10.5)+inner+'</data></slide>'
    open(os.path.join(BASE,'pages_v3',name+'.xml'),'w',encoding='utf-8').write(v3)
    big=re.sub(r'fontSize="([0-9.]+)"', lambda m: 'fontSize="%s"' % (('%.2f'%(float(m.group(1))*1.25)).rstrip('0').rstrip('.')), inner)
    if name=='p09':
        vbig='<slide xmlns="https://www.larkoffice.com/sml/2.0"><style><fill><fillColor color="rgba(255, 255, 255, 1)"/></fill></style><data>'+big+'</data>'+note+'</slide>'
    else:
        vbig='<slide xmlns="https://www.larkoffice.com/sml/2.0"><style><fill><fillColor color="rgba(255, 255, 255, 1)"/></fill></style><data>'+tag(tagtext,13.0)+big+'</data></slide>'
    open(os.path.join(BASE,'pages_big',name+'.xml'),'w',encoding='utf-8').write(vbig)
    print(name,'written')
