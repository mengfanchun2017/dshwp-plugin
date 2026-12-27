import re
x=open(r'C:\dsh\dw-plugin\lark-work\verify\big-copy.xml',encoding='utf-8').read()
slides=re.findall(r'(?s)<slide\s+id="([^"]+)"[^>]*>(.*?)</slide>', x)
print('slides',len(slides))
for i,(sid,body) in enumerate(slides,1):
    imgs=re.findall(r'<img[^>]*src="([^"]+)"[^>]*>', body)
    print(i,sid,'imgs',len(imgs), imgs[:2])
