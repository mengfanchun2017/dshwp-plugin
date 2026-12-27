import re
x=open(r'C:\dsh\dw-plugin\lark-work\pages\p04.xml',encoding='utf-8').read()
texts=[]
for p in re.findall(r'(?s)<p[^>]*>(.*?)</p>', x):
    t=re.sub(r'<[^>]+>','',p).strip()
    if t: texts.append(t)
for t in texts:
    if '405' in t or '2026年7—11月' in t or '知识库运营看板口径' in t or '知识库 454' in t:
        print('>>',t)
print('count 覆盖 405 人:', x.count('覆盖 405 人'), 'count 2026年7—11月累计:', x.count('2026年7—11月累计'))
