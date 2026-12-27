p=r'C:\dsh\dw-plugin\lark-work\docs\online_manuscript_v2.xml'
x=open(p,encoding='utf-8').read(); print('before',x.count('翻三倍')); x=x.replace('产出翻三倍','产出增至3倍'); open(p,'w',encoding='utf-8').write(x); print('after',x.count('翻三倍'))
