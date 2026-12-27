from PIL import Image
import os
out=r'C:\dsh\dw-plugin\lark-work\final-assets'
inv=Image.open(r'C:\dsh\dw-plugin\lark-work\ref-app-src\assets\shots\invest_new.png').convert('RGB')
crops=[inv.crop((390,40,2330,1080)), inv.crop((2300,300,3140,1040)), inv.crop((390,1050,3160,1700)), inv.crop((390,1680,3160,2000))]
panels=[]
for c in crops:
    panels.append(c.resize((820,int(c.height*820/c.width)),Image.LANCZOS))
gap=16
H=sum(p.height for p in panels)+gap*(len(panels)-1)
canvas=Image.new('RGB',(820,H),(245,248,251)); y=0
for p in panels:
    canvas.paste(p,(0,y)); y+=p.height+gap
canvas.save(os.path.join(out,'p5_humandays_long.jpg'),quality=90)
print(canvas.size,'h/w',round(canvas.height/canvas.width,3))
