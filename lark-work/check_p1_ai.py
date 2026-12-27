import re
x=open(r'C:\dsh\dw-plugin\lark-work\QfL5-slides.BACKUP-original.xml',encoding='utf-8').read()
s=x[x.find('<slide id="pYX"'):x.find('</slide>',x.find('<slide id="pYX"'))+8]
texts=re.findall(r'<span[^>]*>(.*?)</span>', s)
for t in texts:
    if 'AI' in t and (re.search(r'AI\s', t) or re.search(r'\sAI', t)):
        print(repr(t))
