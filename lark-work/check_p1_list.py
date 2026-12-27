import re
x=open(r'C:\dsh\dw-plugin\lark-work\QfL5-slides.BACKUP-original.xml',encoding='utf-8').read()
# find slide 1 segment
s=x[x.find('<slide id="pYX"'):x.find('</slide>',x.find('<slide id="pYX"'))+8]
print('ol count',s.count('<ol'),'ul count',s.count('<ul'),'li count',s.count('<li'))
for m in re.finditer(r'<(ol|ul)[^>]*>', s):
    print(m.group(0))
print(s[:200])
# print first 80 chars of a content with list
idx=s.find('<ol')
print(s[idx:idx+500] if idx>=0 else 'no ol')
