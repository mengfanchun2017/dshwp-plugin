import json
j=json.load(open(r'C:\dsh\dw-plugin\lark-work\sheet2026-values.json',encoding='utf-8'))
d=j.get('data',j)
r=d['ranges'][0]
cells=r['cells']
print('range',r.get('actual_range'),'rows',len(cells))
for ridx,row in enumerate(cells,1):
    if ridx<2 or ridx>16: continue
    vals=[]
    for cidx,c in enumerate(row,1):
        if isinstance(c,dict):
            v=c.get('value')
        else:
            v=c
        if v is not None and str(v).strip():
            vals.append((cidx,str(v).replace('\n',' / ')))
    print(ridx, vals)
