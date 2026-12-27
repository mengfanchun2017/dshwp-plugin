import os
p4=r'C:\dsh\dw-plugin\lark-work\pages\p04.xml'
x=open(p4,encoding='utf-8').read()
x=x.replace('2026-11 口径','2026年7—11月口径').replace('覆盖 405 人','2026年7—11月累计').replace('季度环比增长','知识库运营看板口径')
open(p4,'w',encoding='utf-8').write(x)
p6=r'C:\dsh\dw-plugin\lark-work\pages\p06.xml'
x=open(p6,encoding='utf-8').read()
old='技术办负责技术标准、架构要求、评审要点的解释与更新——把一次判断沉淀为可复用的尺子。'
new='技术办在评审中解释技术标准与架构要求，把有效判断沉淀为可复用的评审要点。'
print('p6 replace count', x.count(old))
x=x.replace(old,new)
open(p6,'w',encoding='utf-8').write(x)
