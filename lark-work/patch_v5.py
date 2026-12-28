import re
p=r'C:\dsh\dw-plugin\lark-work\build_v5_pages.py'
x=open(p,encoding='utf-8').read()
print('tagtext count', x.count("tagtext='第三块｜岗位与思路'"))
x=x.replace("tagtext='第三块｜岗位与思路'","tagtext='03'")
x=x.replace("tag(tagtext,9)","tag(tagtext,10.5)").replace("tag(tagtext,10.8)","tag(tagtext,13.0)")
# P8 axis labels
x=x.replace("para('↑ 沉淀潜力（跨年可复用）', fs=6.9, color=MUTED, line=1.2)], fs=6.9, color=MUTED, line=1.2)",
            "para('↑ 沉淀潜力（跨年可复用）', fs=8.6, bold=True, color=BLUE, line=1.2)], fs=8.6, bold=True, color=BLUE, line=1.2)")
x=x.replace("para('当期部门价值（今年能兑现）→', fs=6.9, color=MUTED, align='right', line=1.2)], fs=6.9, color=MUTED, align='right', line=1.2)",
            "para('当期部门价值（今年能兑现）→', fs=8.6, bold=True, color=BLUE, align='right', line=1.2)], fs=8.6, bold=True, color=BLUE, align='right', line=1.2)")
# quadrant names size 7.4 -> 8.0 (both para & shape)
x=x.replace("fs=7.4, bold=True, color=MUTED, line=1.2)], fs=7.4, bold=True, color=MUTED, line=1.2)","fs=8.0, bold=True, color=MUTED, line=1.2)], fs=8.0, bold=True, color=MUTED, line=1.2)")
x=x.replace("fs=7.4, bold=True, color=BLUE, align='right', line=1.2)], fs=7.4, bold=True, color=BLUE, align='right', line=1.2)","fs=8.0, bold=True, color=BLUE, align='right', line=1.2)], fs=8.0, bold=True, color=BLUE, align='right', line=1.2)")
# replace dot_block function
old=re.search(r"    def dot_block\(num, cx, cy, title, summ\):.*?        return out\n", x, flags=re.S)
new="""    def dot_block(num, cx, cy, title, summ):
        bx = cx-74; by = cy-11
        out = rect(bx, by, 22, 22, BLUE, typ='ellipse')
        out += shape_text(bx, by, 22, 22, [para(num, fs=8.4, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0)], fs=8.4, bold=True, color='rgba(255,255,255,1)', align='center', line=1.0, valign='middle')
        out += shape_text(bx+26, cy-21, 134, 42, [para(title, fs=10.2, bold=True, color=BODY, line=1.1), para(summ, fs=7.8, color=BODY, line=1.2)], fs=7.8, line=1.2, valign='middle')
        return out
"""
if old: x=x[:old.start()]+new+x[old.end():]; print('dot_block replaced')
# remove method line
mline="    s += shape_text(qx+8, qy+qh-20, qw-16, 16, [para('学框架 → 沉案例 → 萃知识 → 嵌流程　｜　先落出成绩、再沉淀资产', fs=7.1, bold=True, color=BLUE, align='center', line=1.2)], fs=7.1, bold=True, color=BLUE, align='center', line=1.2)\n"
print('method line', x.count(mline))
x=x.replace(mline,'')
# right card fonts
x=x.replace("para([(num+'　',{'fs':11.2,'bold':True,'color':BLUE}), (title,{'fs':10.8,'bold':True,'color':BLUE})], fs=10.8, bold=True, color=BLUE, line=1.2)], fs=10.8, bold=True, color=BLUE, line=1.2)","para([(num+'　',{'fs':11.4,'bold':True,'color':BLUE}), (title,{'fs':11.0,'bold':True,'color':BLUE})], fs=11.0, bold=True, color=BLUE, line=1.2)], fs=11.0, bold=True, color=BLUE, line=1.2)")
x=x.replace("shape_text(422, y+23, 486, 44, [para(body, fs=8.1, color=BODY, line=1.3)], fs=8.1, line=1.3)","shape_text(422, y+23, 486, 44, [para(body, fs=8.6, color=BODY, line=1.3)], fs=8.6, line=1.3)")
x=x.replace("shape_text(422, y+68, 486, 16, [para(effect, fs=7.6, bold=True, color=BLUE, line=1.2)], fs=7.6, bold=True, color=BLUE, line=1.2)","shape_text(422, y+68, 486, 16, [para(effect, fs=8.0, bold=True, color=BLUE, line=1.2)], fs=8.0, bold=True, color=BLUE, line=1.2)")
# P9 section replace
oldp9=re.search(r"    # P9 \(custom without header/title/tag\)\n.*?    pages\['p09'\]=s\n", x, flags=re.S)
newp9="""    # P9 (open, airy closing; no title/tag/name)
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
"""
if oldp9: x=x[:oldp9.start()]+newp9+x[oldp9.end():]; print('p9 replaced')
open(p,'w',encoding='utf-8').write(x)
print('patched')
