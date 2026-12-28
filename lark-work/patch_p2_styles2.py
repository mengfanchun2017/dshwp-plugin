p=r'C:\dsh\dw-plugin\lark-work\build_p2_p4_v5.py'
x=open(p,encoding='utf-8').read()
# add LIGHTER constant
x=x.replace("BLUE, BODY, MUTED, LIGHT, BORDER, LIGHTBLUE = mod.BLUE, mod.BODY, mod.MUTED, mod.LIGHT, mod.BORDER, mod.LIGHTBLUE\n", "BLUE, BODY, MUTED, LIGHT, BORDER, LIGHTBLUE = mod.BLUE, mod.BODY, mod.MUTED, mod.LIGHT, mod.BORDER, mod.LIGHTBLUE\nLIGHTER='rgba(240, 246, 253, 1)'\n")
old="""s += card(694, 150, 226, 116, fill=LIGHTBLUE, border=None)
s += shape_text(704, 158, 208, 100, [
    para('2026年原计划', fs=9.4, bold=True, color=BLUE, line=1.2),
    para([('1208',{'fs':30,'bold':True,'color':BLUE}), ('万元',{'fs':11,'bold':True,'color':BLUE})], fs=30, bold=True, color=BLUE, line=1.05),
], fs=9.4, line=1.2, valign='middle')
s += card(694, 274, 226, 116, fill=LIGHTBLUE, border=None)
s += shape_text(704, 282, 208, 100, [
    para('三项措施完成后', fs=9.4, bold=True, color=BLUE, line=1.2),
    para([('616',{'fs':30,'bold':True,'color':BLUE}), ('万元',{'fs':11,'bold':True,'color':BLUE}), ('　节约49%',{'fs':8.0,'bold':True,'color':BLUE})], fs=30, bold=True, color=BLUE, line=1.05),
], fs=9.4, line=1.2, valign='middle')
s += card(694, 400, 226, 84, fill=LIGHTBLUE, border=None)
s += shape_text(704, 403, 208, 80, [
    para([('算力规模未变，产出增至3倍',{'bold':True,'color':BLUE})], fs=8.2, line=1.2),
    para('9台租用+2台自建=11台算力机，全年总量未变；可提供的日均Token算力由年初10亿提升至30亿。', fs=7.4, color=BODY, line=1.3),
], fs=7.6, line=1.3)"""
new="""s += card(694, 150, 226, 116, fill=LIGHTER, border=None)
s += shape_text(704, 169, 208, 16, [para('2026年原计划', fs=9.4, bold=True, color=BLUE, line=1.2)], fs=9.4, bold=True, color=BLUE, line=1.2)
s += shape_text(704, 196, 208, 40, [para([('1208',{'fs':30,'bold':True,'color':BLUE}), ('万元',{'fs':11,'bold':True,'color':BLUE})], fs=30, bold=True, color=BLUE, line=1.0)], fs=30, bold=True, color=BLUE, line=1.0)
s += card(694, 274, 226, 116, fill=LIGHTER, border=None)
s += shape_text(704, 293, 208, 16, [para('三项措施完成后', fs=9.4, bold=True, color=BLUE, line=1.2)], fs=9.4, bold=True, color=BLUE, line=1.2)
s += shape_text(704, 320, 222, 40, [para([('616',{'fs':30,'bold':True,'color':BLUE}), ('万元',{'fs':11,'bold':True,'color':BLUE}), ('，节约',{'fs':11,'bold':True,'color':BLUE}), ('49',{'fs':30,'bold':True,'color':BLUE}), ('%',{'fs':11,'bold':True,'color':BLUE})], fs=30, bold=True, color=BLUE, line=1.0)], fs=30, bold=True, color=BLUE, line=1.0)
s += card(694, 400, 226, 84, fill=LIGHTER, border=None)
s += shape_text(704, 403, 208, 80, [
    para([('算力规模未变，产出增至',{'fs':8.8,'bold':True,'color':BLUE}),('3',{'fs':20,'bold':True,'color':BLUE}),('倍',{'fs':8.8,'bold':True,'color':BLUE})], fs=9.0, bold=True, color=BLUE, line=1.1),
    para('9台租用+2台自建=11台算力机，全年总量未变；可提供的日均Token算力由年初10亿提升至30亿。', fs=7.9, color=BODY, line=1.3),
], fs=7.9, line=1.3)"""
print('block count', x.count(old)); x=x.replace(old,new)
open(p,'w',encoding='utf-8').write(x)
