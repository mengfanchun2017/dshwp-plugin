from PIL import Image
import os
base=r'C:\dsh\dw-plugin\lark-work\shots2'; out=r'C:\dsh\dw-plugin\lark-work\final-assets'
ds=Image.open(os.path.join(base,'deepseek_usage.jpg')).convert('RGB')
tp=Image.open(os.path.join(base,'tokenplus_usage.jpg')).convert('RGB')
ds_c=ds.crop((330,80,1950,720)); tp_c=tp.crop((320,170,1950,690))
panels=[im.resize((820,int(im.height*820/im.width)),Image.LANCZOS) for im in (ds_c,tp_c)]
gap=12; W=820; H=sum(p.height for p in panels)+gap
canvas=Image.new('RGB',(W,H),(240,243,247)); y=0
for p in panels: canvas.paste(p,(0,y)); y+=p.height+gap
canvas.save(os.path.join(out,'p7_ai_tokens.jpg'),quality=92)
print('p7_ai_tokens',canvas.size,'h/w',round(canvas.height/canvas.width,3))
