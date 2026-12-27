import re
x=open(r'C:\dsh\dw-plugin\lark-work\verify\final-slides.xml',encoding='utf-8').read()
slides=re.findall(r'(?s)<slide\s+id="([^"]+)"[^>]*>(.*?)</slide>', x)
print('slides',len(slides))
for i,(sid,body) in enumerate(slides,1):
    texts=[]
    for p in re.findall(r'(?s)<p[^>]*>(.*?)</p>', body):
        t=re.sub(r'<[^>]+>','',p).strip()
        if t: texts.append(t)
    imgs=len(re.findall(r'<img\b', body))
    pn=re.findall(r'\d\d / \d\d', ' '.join(texts))
    print(i, sid, 'imgs',imgs,'page',pn[:2], '|', ' / '.join(texts)[:140])
