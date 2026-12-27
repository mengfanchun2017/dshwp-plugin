import os,re
D=r'C:\dsh\dw-plugin\lark-work\pages_big'
mp={'p02':'plM','p03':'plv','p04':'plq','p05':'plB'}
for n,sid in mp.items():
    p=os.path.join(D,n+'.xml'); x=open(p,encoding='utf-8').read()
    x=re.sub(r'^<slide xmlns="https://www.larkoffice.com/sml/2.0" id="[^"]+"', '<slide xmlns="https://www.larkoffice.com/sml/2.0" id="%s"'%sid, x)
    open(p,'w',encoding='utf-8').write(x)
    print(n,sid, x[:120])
