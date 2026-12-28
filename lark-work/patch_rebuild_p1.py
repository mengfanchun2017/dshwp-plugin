import re
p=r'C:\dsh\dw-plugin\lark-work\rebuild_p1_v7.py'
x=open(p,encoding='utf-8').read()
x=x.replace("tree=ET.parse(src); pres=tree.getroot()", "raw=open(src,encoding='utf-8').read().replace(' xmlns=\"https://www.larkoffice.com/sml/2.0\"','')\ntree=ET.ElementTree(ET.fromstring(raw)); pres=tree.getroot()")
open(p,'w',encoding='utf-8').write(x)
