import re, os, glob
base=r'C:\dsh\dw-plugin\lark-work'
# fix fullwidth space in p2
for folder in ['pages_v3','pages_big']:
    p=os.path.join(base,folder,'p02.xml')
    x=open(p,encoding='utf-8').read().replace('616万元　节约49%','616万元，节约49%'); open(p,'w',encoding='utf-8').write(x)
def norm(t):
    t=re.sub(r'(?<=[\u4e00-\u9fff])[ \t]+(?=[A-Za-z0-9])','',t)
    t=re.sub(r'(?<=[A-Za-z0-9])[ \t]+(?=[\u4e00-\u9fff])','',t)
    return t
def process(p):
    x=open(p,encoding='utf-8').read()
    x=re.sub(r'>([^<]+)<', lambda m: '>'+norm(m.group(1))+'<', x)
    open(p,'w',encoding='utf-8').write(x)
for folder in ['pages_v3','pages_big']:
    for p in glob.glob(os.path.join(base,folder,'p*.xml')):
        process(p)
for p in [os.path.join(base,'docs','online_manuscript_v2.xml'), os.path.join(base,'docs','p8_report_v2.xml')]:
    process(p)
print('normalized')
