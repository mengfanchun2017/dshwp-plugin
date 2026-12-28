for folder in ['pages_v3','pages_big']:
    p=rf'C:\dsh\dw-plugin\lark-work\{folder}\p01.xml'
    x=open(p,encoding='utf-8').read()
    x=x.replace('marginLeft="0" indent="0">• Oracle10g','marginLeft="18" indent="-18">1. Oracle10g')
    x=x.replace('marginLeft="0" indent="0">• IBMp','marginLeft="18" indent="-18">2. IBMp')
    open(p,'w',encoding='utf-8').write(x)
    print(folder, x.count('•'))
