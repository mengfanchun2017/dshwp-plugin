p=r'C:\dsh\dw-plugin\lark-work\compose_p5_v3.py'
x=open(p,encoding='utf-8').read()
x=x.replace('inv.crop((430,40,2330,1080))','inv.crop((470,40,2330,1080))').replace('inv.crop((430,1050,3185,1700))','inv.crop((470,1050,3185,1700))').replace('inv.crop((430,1680,3185,2000))','inv.crop((470,1680,3185,2000))')
old="y+=8\nd.line([(30,y),(W-30,y)],fill=(225,230,238),width=1); y+=10"
new="y+=10\nd.text((30,y),'详细说明（节选）',font=font(18,True),fill=(31,78,121)); y+=30\ny=draw_paras(y,[('三层为核心业务子部门，按业务线归位：Services（App Store、iCloud、Apple Music等）、Software Engineering（iOS、macOS、Safari等）、Hardware Engineering（iPhone、iPad、Mac等）、Hardware Technologies（Apple Silicon、GPU等）、AI/ML（基础模型、Apple Intelligence、Core ML、Siri）、Marketing、People and Retail、Operations。',16,False,(31,35,41),6)])\ny+=6\nd.line([(30,y),(W-30,y)],fill=(225,230,238),width=1); y+=10"
print('count old',x.count(old)); x=x.replace(old,new)
open(p,'w',encoding='utf-8').write(x)
