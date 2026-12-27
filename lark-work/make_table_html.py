import json, html
j=json.load(open(r'C:\dsh\dw-plugin\lark-work\sheet2026-style.json',encoding='utf-8'))
d=j.get('data',j); cells=d['ranges'][0]['cells']
def val(r,c):
    # r,c 1-based sheet coords
    v=cells[r-2][c-2]
    if isinstance(v,dict): v=v.get('value')
    return '' if v is None else str(v)
def st(r,c):
    v=cells[r-2][c-2]
    return v.get('cell_styles',{}) if isinstance(v,dict) else {}
# Build grid rows (B=2 .. R=18)
cols=['B','C','D']+[f'E{i}' for i in range(0)]  # placeholder
# define column widths B..R
widths=[135,157,143]+[76]*9+[83]*3+[96,182]
# merges: (r1,c1,r2,c2) with c relative 0=B
merges=[(2,0,2,15),(3,0,3,2),(4,0,10,0),(4,1,5,1),(6,1,7,1),(8,1,10,1),(10,3,10,5),(10,6,10,8),(10,9,10,10),(10,11,10,14),(12,1,12,2),(13,0,16,0),(13,1,13,2),(14,1,14,2),(15,1,15,2),(16,1,16,2)]
# map cell -> (rowspan,colspan) and skip set
span={}; skip=set()
for r1,c1,r2,c2 in merges:
    span[(r1,c1)]=(r2-r1+1,c2-c1+1)
    for r in range(r1,r2+1):
        for c in range(c1,c2+1):
            if (r,c)!=(r1,c1): skip.add((r,c))
# row heights for rows 2..16
rh={2:40,3:34,4:40,5:40,6:58,7:58,8:40,9:40,10:44,11:40,12:40,13:30,14:32,15:30,16:34}
def cssval(v): return '<br/>'.join(html.escape(x) for x in v.split('\n'))
parts=[]
parts.append('<!doctype html><html><head><meta charset="utf-8"><style>')
parts.append('*{box-sizing:border-box} body{margin:0;padding:18px;background:#ffffff} table{border-collapse:collapse;table-layout:fixed;font-family:"Microsoft YaHei","PingFang SC",sans-serif;font-size:15px;color:#111;}')
parts.append('td{border:1px solid #1f2329;padding:2px 4px;text-align:center;vertical-align:middle;line-height:1.18;word-break:break-word;}')
parts.append('td.left{text-align:left}.title{font-size:20px;font-weight:700;height:44px}.bold{font-weight:700}.blue{color:#4e83fd;font-weight:700}.orange{color:#ff8800;font-weight:700}.muted{font-size:13.5px}')
parts.append('</style></head><body><table>')
parts.append('<colgroup>'+''.join(f'<col style="width:{w}px">' for w in widths)+'</colgroup>')
for r in range(2,17):
    parts.append(f'<tr style="height:{rh[r]}px">')
    for c in range(0,17):  # B..R
        if (r,c) in skip: continue
        sc=st(r,c+2); bg=sc.get('background_color')
        classes=[]
        if sc.get('font_weight')=='bold': classes.append('bold')
        rs,cs=span.get((r,c),(1,1))
        attrs=f' rowspan="{rs}" colspan="{cs}"' if (rs>1 or cs>1) else ''
        style=''
        if bg and bg.lower() not in ('#ffffff','#fff'): style+=f'background:{bg};'
        v=val(r,c+2)
        # special colors based on sheet styles
        fc=sc.get('font_color')
        if fc=='#4e83fd': classes.append('blue')
        if fc=='#ff8800': classes.append('orange')
        if r==2: classes.append('title')
        if (r,c) in [(6,1)]: classes.append('muted')
        cls=' class="'+' '.join(classes)+'"' if classes else ''
        parts.append(f'<td{attrs}{cls}{(" style=\""+style+"\"") if style else ""}>{cssval(v)}</td>')
    parts.append('</tr>')
parts.append('</table></body></html>')
open(r'C:\dsh\dw-plugin\lark-work\p2_table.html','w',encoding='utf-8').write('\n'.join(parts))
print('written')


