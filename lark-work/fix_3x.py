import os
for p in [r'C:\dsh\dw-plugin\lark-work\pages_v3\p02.xml', r'C:\dsh\dw-plugin\lark-work\pages_big\p02.xml', r'C:\dsh\dw-plugin\lark-work\docs\online_manuscript_v2.xml']:
    x=open(p,encoding='utf-8').read()
    old='算力规模未变，产出翻三倍'
    print(os.path.basename(p), x.count(old))
    x=x.replace(old,'算力规模未变，产出增至3倍')
    open(p,'w',encoding='utf-8').write(x)
