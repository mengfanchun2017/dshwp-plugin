for folder in ['pages_v3','pages_big']:
    p=rf'C:\dsh\dw-plugin\lark-work\{folder}\p08.xml'
    x=open(p,encoding='utf-8').read()
    print(folder, x.count('用一次通过率、重复问题率检验'))
    x=x.replace('· 用一次通过率、重复问题率检验','· 以评审质量与返工情况检验')
    open(p,'w',encoding='utf-8').write(x)
