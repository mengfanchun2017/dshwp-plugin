for folder in ['pages_v3','pages_big']:
    p=rf'C:\dsh\dw-plugin\lark-work\{folder}\p07.xml'
    x=open(p,encoding='utf-8').read()
    old='原计划1,207.6万元→实际615.6万元，降幅49%'
    print(folder, x.count(old))
    x=x.replace(old,'原计划1208万元→实际616万元，节约49%')
    open(p,'w',encoding='utf-8').write(x)
