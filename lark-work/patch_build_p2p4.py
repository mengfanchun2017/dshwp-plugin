p=r'C:\dsh\dw-plugin\lark-work\build_p2_p4_v5.py'
x=open(p,encoding='utf-8').read()
# tag replacements
x=x.replace("tag('第二块｜主要实绩',9)","tag('02',10.5)").replace("tag('第二块｜主要实绩',10.8)","tag('02',13.0)")
# P2 right cards fill & label colors
print('card1', x.count("s += card(694, 150, 226, 116)"))
x=x.replace("s += card(694, 150, 226, 116)","s += card(694, 150, 226, 116, fill=LIGHTBLUE, border=None)")
x=x.replace("s += card(694, 274, 226, 116)","s += card(694, 274, 226, 116, fill=LIGHTBLUE, border=None)")
x=x.replace("para('2026年原计划', fs=9.4, bold=True, color=BODY, line=1.2)","para('2026年原计划', fs=9.4, bold=True, color=BLUE, line=1.2)")
x=x.replace("para('三项措施完成后', fs=9.4, bold=True, color=BODY, line=1.2)","para('三项措施完成后', fs=9.4, bold=True, color=BLUE, line=1.2)")
# token card align y/h
x=x.replace("s += card(694, 398, 226, 98, fill=LIGHTBLUE, border=None)","s += card(694, 400, 226, 84, fill=LIGHTBLUE, border=None)")
x=x.replace("s += shape_text(704, 403, 208, 90, [","s += shape_text(704, 403, 208, 80, [")
# P4 callout summary
old_start="s += shape_text(446, 350, 464, 136, ["
# locate callout block and replace its 5 paras with 2
import re
pat=re.compile(r"s \+= shape_text\(446, 350, 464, 136, \[\n(?:.*\n){1,10}?\], fs=8\.2, line=1\.35\)")
new_call="""s += shape_text(446, 350, 464, 136, [
    para('团队：积极主动、爱学习、能出成果', fs=11.0, bold=True, color=BLUE, line=1.2),
    para('这是一支积极主动、学习氛围浓厚的团队：大家主动承担任务、互相补位，边学边干、学完就用；在知识库建设、AI应用和场景落地上形成了不少成果，也沉淀了可复用的方法。', fs=9.4, color=BODY, line=1.45),
], fs=9.4, line=1.45, valign='middle')"""
x2,n=pat.subn(new_call,x)
print('callout replaced',n)
if n==1: x=x2
open(p,'w',encoding='utf-8').write(x)
print('done')
