import re
x=open(r'C:\dsh\dw-plugin\lark-work\verify\cost-opt-20260520.xml',encoding='utf-8').read()
slides=re.findall(r'(?s)<slide\s+id="([^"]+)"[^>]*>(.*?)</slide>', x)
print('slides',len(slides))
for i,(sid,body) in enumerate(slides,1):
    lines=[]
    for p in re.findall(r'(?s)<p[^>]*>(.*?)</p>', body):
        t=re.sub(r'<[^>]+>','',p).strip()
        if t: lines.append(t)
    print('\n===== SLIDE',i,sid,'=====')
    print(' | '.join(lines)[:3000])
