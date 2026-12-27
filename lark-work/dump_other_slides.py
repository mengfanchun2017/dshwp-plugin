import re
for p in [r'C:\dsh\dw-plugin\lark-work\slides-v0.xml', r'C:\dsh\dw-plugin\lark-work\slides-copy.xml']:
    print('\n####', p)
    x=open(p,encoding='utf-8').read()
    print('chars', len(x))
    slides=re.findall(r'(?s)<slide\s+id="([^"]+)"[^>]*>(.*?)</slide>', x)
    print('slides', len(slides))
    for i,(sid,body) in enumerate(slides,1):
        paras=re.findall(r'(?s)<p[^>]*>(.*?)</p>', body)
        lines=[]
        for pp in paras:
            t=re.sub(r'<[^>]+>','',pp).strip()
            if t: lines.append(t)
        print(f'--- slide {i} ({sid}) ---')
        print(' | '.join(lines)[:1200])
