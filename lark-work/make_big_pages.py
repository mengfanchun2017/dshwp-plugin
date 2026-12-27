# -*- coding: utf-8 -*-
import os, re, json
BASE=r'C:\dsh\dw-plugin\lark-work'; SRC=os.path.join(BASE,'pages_v3'); DST=os.path.join(BASE,'pages_big'); os.makedirs(DST,exist_ok=True)
tokens=json.load(open(os.path.join(BASE,'tokens.json'),encoding='utf-8'))
rev={v:k for k,v in tokens.items()}
FACTOR=1.25
def scale_xml(x):
    def repl(m):
        v=float(m.group(1)); nv=round(v*FACTOR,2)
        s=('%.2f'%nv).rstrip('0').rstrip('.')
        return 'fontSize="%s"'%s
    x=re.sub(r'fontSize="([0-9.]+)"', repl, x)
    # replace image tokens by @ paths
    def repl_src(m):
        tok=m.group(1)
        if tok.startswith('@'): return m.group(0)
        fn=rev.get(tok)
        if not fn:
            print('WARN unknown token',tok)
            return m.group(0)
        return m.group(0).replace(tok,'@./lark-work/final-assets/'+fn).replace('src="@','src="@')
    x=re.sub(r'<img[^>]*src="([^"]+)"[^>]*>', repl_src, x)
    return x
for n in ['p02','p03','p04','p05','p06','p07','p08','p09']:
    x=open(os.path.join(SRC,n+'.xml'),encoding='utf-8').read()
    x=scale_xml(x)
    open(os.path.join(DST,n+'.xml'),'w',encoding='utf-8').write(x)
    print(n,'written')
