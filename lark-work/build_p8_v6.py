# -*- coding: utf-8 -*-
import os, re, html, importlib.util
BASE=r'C:\dsh\dw-plugin\lark-work'
spec=importlib.util.spec_from_file_location('bs', os.path.join(BASE,'build_slides.py'))
mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
header, shape_text, card, rect, line, para = mod.header, mod.shape_text, mod.card, mod.rect, mod.line, mod.para
BLUE, BODY, MUTED, LIGHT, BORDER = mod.BLUE, mod.BODY, mod.MUTED, mod.LIGHT, mod.BORDER
def tag(text, fs):
    color='rgba(31, 78, 121, 1)'
    return ('<shape width="102.96" height="16" topLeftX="817.2" topLeftY="47" type="text">'
            '<content verticalAlign="top" fontSize="%s" fontFamily="Microsoft YaHei" color="%s" bold="true" italic="false" underline="false" strikethrough="false" lineSpacing="multiple:1.2" textAlign="right" defaultTabSize="36">'
            '<p textAlign="right" lineSpacing="multiple:1.2" defaultTabSize="36"><span color="%s" fontSize="%s" fontFamily="Microsoft YaHei" bold="true" italic="false" strikethrough="false" underline="false">%s</span></p></content></shape>') % (fs,color,color,fs,html.escape(text,quote=False))
s = header('工作思路　学·沉·萃·落：把个人经验变成组织资产', 8)
qx,qy,qw,qh = 39.6,104,356,388
s += card(qx,qy,qw,qh, fill=LIGHT, border=BORDER, topbar=False)
gx,gy,gw,gh = 86.0,140.0,302.0,316.0
# quadrant fills
s += rect(gx+1, gy+1, gw/2-1, gh/2-1, 'rgba(236, 244, 253, 1)')
s += rect(gx+gw/2, gy+1, gw/2-1, gh/2-1, 'rgba(216, 232, 251, 1)')
s += rect(gx+1, gy+gh/2, gw/2-1, gh/2-1, 'rgba(250, 251, 253, 1)')
s += rect(gx+gw/2, gy+gh/2, gw/2-1, gh/2-1, 'rgba(236, 244, 253, 1)')
# axes at left & bottom
s += line(gx, gy+gh, gx, gy-10, color=BLUE, width=2.2)
s += line(gx, gy+gh, gx+gw+10, gy+gh, color=BLUE, width=2.2)
s += shape_text(gx-10, gy-30, 24, 20, [para('↑', fs=15, bold=True, color=BLUE, align='center', line=1.0)], fs=15, bold=True, color=BLUE, align='center', line=1.0)
s += shape_text(gx+gw+4, gy+gh-13, 24, 20, [para('→', fs=15, bold=True, color=BLUE, align='center', line=1.0)], fs=15, bold=True, color=BLUE, align='center', line=1.0)
# mid gridlines
s += line(gx+gw/2, gy+1, gx+gw/2, gy+gh-1, color='rgba(140, 158, 180, 1)', width=1.2)
s += line(gx+1, gy+gh/2, gx+gw-1, gy+gh/2, color='rgba(140, 158, 180, 1)', width=1.2)
# axis labels
s += shape_text(gx+2, gy-27, 306, 15, [para('Y轴：沉淀潜力（跨年可复用）', fs=8.4, bold=True, color=BLUE, line=1.2)], fs=8.4, bold=True, color=BLUE, line=1.2)
s += shape_text(gx+gw-262, gy+gh+5, 262, 15, [para('X轴：当期部门价值（今年能兑现）', fs=8.4, bold=True, color=BLUE, align='right', line=1.2)], fs=8.4, bold=True, color=BLUE, align='right', line=1.2)
# quadrant names
s += shape_text(gx+8, gy+6, 130, 12, [para('长期资产区', fs=8.0, bold=True, color=MUTED, line=1.2)], fs=8.0, bold=True, color=MUTED, line=1.2)
s += shape_text(gx+gw-108, gy+6, 100, 12, [para('优先杠杆区', fs=8.0, bold=True, color=BLUE, align='right', line=1.2)], fs=8.0, bold=True, color=BLUE, align='right', line=1.2)
s += shape_text(gx+8, gy+gh/2+6, 130, 12, [para('基础投入区', fs=8.0, bold=True, color=MUTED, line=1.2)], fs=8.0, bold=True, color=MUTED, line=1.2)
s += shape_text(gx+gw-108, gy+gh/2+6, 100, 12, [para('当期见效区', fs=8.0, bold=True, color=MUTED, align='right', line=1.2)], fs=8.0, bold=True, color=MUTED, align='right', line=1.2)
# aligned points
qcx_l=gx+gw/4; qcx_r=gx+3*gw/4; qcy_t=gy+gh/4; qcy_b=gy+3*gh/4
def dot_block(num, cx, cy, title, summ):
    bx=cx-72; by=cy-11
    out=rect(bx, by, 22, 22, BLUE, typ='ellipse')
    out+=shape_text(bx, by, 22, 22, [para(num, fs=8.4, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0)], fs=8.4, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0, valign='middle')
    out+=shape_text(bx+26, cy-21, 126, 42, [para(title, fs=10.2, bold=True, color=BODY, line=1.1), para(summ, fs=7.8, color=BODY, line=1.2)], fs=7.8, line=1.2, valign='middle')
    return out
s += dot_block('01', qcx_l, qcy_b, '学框架·对标准', '先学框架，再对标准')
s += dot_block('02', qcx_l, qcy_t, '沉案例·出隐性', '把经验写下来')
s += dot_block('03', qcx_r, qcy_t, '萃知识·建资产', '让知识可检索')
s += dot_block('04', qcx_r, qcy_b, '嵌流程·提效率', '把规范嵌进流程')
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
inner=s
for folder,big in [('pages_v3',False),('pages_big',True)]:
    bigxml=re.sub(r'fontSize="([0-9.]+)"', lambda m: 'fontSize="%s"' % (('%.2f'%(float(m.group(1))*1.25)).rstrip('0').rstrip('.')), inner) if big else inner
    open(os.path.join(BASE,folder,'p08.xml'),'w',encoding='utf-8').write('<slide xmlns="https://www.larkoffice.com/sml/2.0"><style><fill><fillColor color="rgba(255, 255, 255, 1)"/></fill></style><data>'+tag('03岗位与思路',12.0 if big else 10.0)+bigxml+'</data></slide>')
print('p08 rebuilt')
