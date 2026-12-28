import re
x=open(r'C:\dsh\dw-plugin\lark-work\pages_v3\p07.xml',encoding='utf-8').read()
for m in re.finditer('1207|615|绩效', x):
    print(x[m.start()-60:m.start()+120].replace('\n',' '))
