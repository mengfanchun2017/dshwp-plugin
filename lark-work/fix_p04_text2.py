import os
p4=r'C:\dsh\dw-plugin\lark-work\pages\p04.xml'
x=open(p4,encoding='utf-8').read()
x=x.replace('12,894 次、2026年7—11月累计。','12,894 次、覆盖 405 人。').replace('1.29 万次，2026年7—11月累计。','1.29 万次，覆盖 405 人。')
open(p4,'w',encoding='utf-8').write(x)
print('fixed; count 2026年7—11月累计 now', x.count('2026年7—11月累计'))
