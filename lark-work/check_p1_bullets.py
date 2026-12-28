x=open(r'C:\dsh\dw-plugin\lark-work\pages_v3\p01.xml',encoding='utf-8').read()
import re
print('bullet spans', x.count('>• '), 'bullet any', x.count('•'))
for m in re.finditer('•', x):
    print(repr(x[m.start()-140:m.start()+100]))
