# -*- coding: utf-8 -*-
import os, re, html, importlib.util
BASE=r'C:\dsh\dw-plugin\lark-work'
spec=importlib.util.spec_from_file_location('bs', os.path.join(BASE,'build_slides.py'))
mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
header, shape_text, card, rect, wrap_slide, para = mod.header, mod.shape_text, mod.card, mod.rect, mod.wrap_slide, mod.para
BLUE, BODY, MUTED, LIGHT, BORDER, LIGHTBLUE = mod.BLUE, mod.BODY, mod.MUTED, mod.LIGHT, mod.BORDER, mod.LIGHTBLUE
LIGHTER='rgba(240, 246, 253, 1)'
def img2(x,y,w,h,key):
    return f'<img src="@./lark-work/final-assets/{key}" width="{w}" height="{h}" topLeftX="{x}" topLeftY="{y}"/>'
def tag(text, fs=9):
    color='rgba(31, 78, 121, 1)'
    return ('<shape width="102.96" height="16" topLeftX="817.2" topLeftY="47" type="text">'
            '<content verticalAlign="top" fontSize="%s" fontFamily="Microsoft YaHei" color="%s" bold="true" italic="false" underline="false" strikethrough="false" lineSpacing="multiple:1.2" textAlign="right" defaultTabSize="36">'
            '<p textAlign="right" lineSpacing="multiple:1.2" defaultTabSize="36"><span color="%s" fontSize="%s" fontFamily="Microsoft YaHei" bold="true" italic="false" strikethrough="false" underline="false">%s</span></p></content></shape>') % (fs,color,color,fs,html.escape(text,quote=False))

# ---- P2 ----
s = header('AI+平台算力优化　统一纳管、三措降本', 2)
s += shape_text(39.6, 96, 880.56, 48, [
    para([('项目定位｜', {'color':BLUE,'bold':True}), ('集团级人工智能平台，统一纳管算力、模型、数据与智能体。', {})], fs=8.6),
    para([('2026三项优化｜', {'color':BLUE,'bold':True}), ('①推理框架优化　②MaaS平台接入　③类CUDA设备试用', {})], fs=8.6),
    para([('落地节点｜', {'color':BLUE,'bold':True}), ('4月dsv4模型MaaS接入→7月自有上线→类CUDA算力机上线', {})], fs=8.6),
], fs=8.6, line=1.35)
s += img2(39.6, 150, 640, 239.76, 'p2_table.png')
s += card(694, 150, 226, 116, fill=LIGHTER, border=None)
s += shape_text(704, 169, 208, 16, [para('2026年原计划', fs=9.4, bold=True, color=BLUE, line=1.2)], fs=9.4, bold=True, color=BLUE, line=1.2)
s += shape_text(704, 196, 208, 40, [para([('1208',{'fs':30,'bold':True,'color':BLUE}), ('万元',{'fs':11,'bold':True,'color':BLUE})], fs=30, bold=True, color=BLUE, line=1.0)], fs=30, bold=True, color=BLUE, line=1.0)
s += card(694, 274, 226, 116, fill=LIGHTER, border=None)
s += shape_text(704, 293, 208, 16, [para('三项措施完成后', fs=9.4, bold=True, color=BLUE, line=1.2)], fs=9.4, bold=True, color=BLUE, line=1.2)
s += shape_text(704, 320, 222, 40, [para([('616',{'fs':30,'bold':True,'color':BLUE}), ('万元',{'fs':11,'bold':True,'color':BLUE}), ('，节约',{'fs':11,'bold':True,'color':BLUE}), ('49',{'fs':30,'bold':True,'color':BLUE}), ('%',{'fs':11,'bold':True,'color':BLUE})], fs=30, bold=True, color=BLUE, line=1.0)], fs=30, bold=True, color=BLUE, line=1.0)
s += card(694, 400, 226, 84, fill=LIGHTER, border=None)
s += shape_text(704, 403, 208, 80, [
    para([('算力规模未变，产出增至',{'fs':8.8,'bold':True,'color':BLUE}),('3',{'fs':20,'bold':True,'color':BLUE}),('倍',{'fs':8.8,'bold':True,'color':BLUE})], fs=9.0, bold=True, color=BLUE, line=1.1),
    para('9台租用+2台自建=11台算力机，全年总量未变；可提供的日均Token算力由年初10亿提升至30亿。', fs=7.9, color=BODY, line=1.3),
], fs=7.9, line=1.3)
mini = [
    ('①推理框架优化', '优化大模型推理框架与底层资源配置（批处理、KV缓存、算子融合、量化等），提升单机吞吐与响应速度——同等算力下承载更多请求。'),
    ('②MaaS平台接入', 'MaaS（Model as a Service，模型即服务）通过API按量调用外部大模型服务；适合非敏感、长尾与波峰需求，按用付费、弹性伸缩。'),
    ('③类CUDA设备试用', '类CUDA指兼容CUDA生态的国产AI加速卡；试点验证兼容性、性能与性价比，为自建算力补齐技术路线，降低单一生态依赖。'),
]
for i,(t,b) in enumerate(mini):
    x = 39.6 + i*217.9
    s += card(x, 400, 204, 84)
    s += shape_text(x+8, 405, 188, 74, [para(t, fs=9.0, bold=True, color=BLUE, line=1.2), para(b, fs=7.1, color=BODY, line=1.32)], fs=7.1, line=1.32)
p2v3 = s
open(os.path.join(BASE,'pages_v3','p02.xml'),'w',encoding='utf-8').write('<slide xmlns="https://www.larkoffice.com/sml/2.0" id="pYQ"><style><fill><fillColor color="rgba(255, 255, 255, 1)"/></fill></style><data>'+tag('02',10.5)+s+'</data></slide>')

# ---- P4 ----
s = header('运维AI先锋队接口人　推动部门把AI变成团队生产力', 4)
s += shape_text(39.6, 94, 880.56, 14, [para('角色：需求归集 · 场景陪跑 · 培训领学 · 成果台账　｜　首批12名队员，覆盖一线运维、技术专业与运维管控', fs=7.8, color=MUTED, line=1.2)], fs=7.8, color=MUTED, line=1.2)
s += img2(39.6, 114, 380, 380*1080/2398, 'p4_training.jpg')
s += shape_text(39.6, 288, 380, 13, [para('2026-10-26—27 ·《大模型智能体开发实战应用》集中培训：线下授课+实操演练（30人）', fs=6.8, color=MUTED, line=1.2)], fs=6.8, color=MUTED, line=1.2)
s += shape_text(39.6, 306, 380, 14, [para('怎么干的', fs=9.8, bold=True, color=BLUE, line=1.2)], fs=9.8, bold=True, color=BLUE, line=1.2)
steps = [
    ('01 建机制', '四表联动：任务清单、工作记录、工作总结、知识库统计，任务全周期留痕。'),
    ('02 带队伍', '四层递进：知识层→数据层→智能体层→综合应用，四类工具上机实操。'),
    ('03 抓场景', '5个场景在跑，2个应用关闭收口；让AI进入日常运维。'),
    ('04 出成果', '知识库总文档524篇、累计访问18867次、整体访问人数556人。'),
]
for i,(t,b) in enumerate(steps):
    col=i%2; row=i//2
    x=39.6+col*192; y=324+row*82
    s += card(x, y, 186, 78, topbar=False)
    s += shape_text(x+7, y+5, 174, 70, [para(t, fs=8.8, bold=True, color=BLUE, line=1.2), para(b, fs=7.0, color=BODY, line=1.28)], fs=7.0, line=1.28)
stats = [
    ('524','篇','知识库总文档','运行维护中心知识库'),
    ('18867','次','累计访问','运行维护中心知识库'),
    ('556','人','整体访问人数','运行维护中心知识库'),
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
    para('团队：积极主动、爱学习、能出成果', fs=11.0, bold=True, color=BLUE, line=1.2),
    para('这是一支积极主动、学习氛围浓厚的团队：大家主动承担任务、互相补位，边学边干、学完就用；在知识库建设、AI应用和场景落地上形成了不少成果，也沉淀了可复用的方法。', fs=9.4, color=BODY, line=1.45),
], fs=9.4, line=1.45, valign='middle')
p4v3 = s
open(os.path.join(BASE,'pages_v3','p04.xml'),'w',encoding='utf-8').write('<slide xmlns="https://www.larkoffice.com/sml/2.0" id="pYz"><style><fill><fillColor color="rgba(255, 255, 255, 1)"/></fill></style><data>'+tag('02',10.5)+s+'</data></slide>')

# big versions scale font sizes 1.25, preserve tag font 10.8
for name,inner,sid in [('p02',p2v3,'plM'),('p04',p4v3,'plq')]:
    big=re.sub(r'fontSize="([0-9.]+)"', lambda m: 'fontSize="%s"' % (('%.2f'%(float(m.group(1))*1.25)).rstrip('0').rstrip('.')), inner)
    open(os.path.join(BASE,'pages_big',name+'.xml'),'w',encoding='utf-8').write('<slide xmlns="https://www.larkoffice.com/sml/2.0" id="'+sid+'"><style><fill><fillColor color="rgba(255, 255, 255, 1)"/></fill></style><data>'+tag('02',13.0)+big+'</data></slide>')
    print(name,'v3+big written')
