p=r'C:\dsh\dw-plugin\lark-work\pages_v3\p03.xml'
x=open(p,encoding='utf-8').read()
x=x.replace('代表性研究报告　知识管理 · 大模型平台 · AI算力规划','代表性研究报告　知识管理·大模型平台·AI算力规划')
x=x.replace('重点研究 ③ AI算力规划','重点研究③AI算力规划')
open(p,'w',encoding='utf-8').write(x)
print('patched')
