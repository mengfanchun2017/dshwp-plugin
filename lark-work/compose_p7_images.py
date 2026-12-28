from PIL import Image
import os
base=r'C:\dsh\dw-plugin\lark-work\shots2'; out=r'C:\dsh\dw-plugin\lark-work\final-assets'
ds=Image.open(os.path.join(base,'deepseek_usage.jpg')).convert('RGB')
tp=Image.open(os.path.join(base,'tokenplus_usage.jpg')).convert('RGB')
print('ds',ds.size,'tp',tp.size)
ds_c=ds.crop((330,80,1950,720)); tp_c=tp.crop((320,115,1950,690))
panels=[]
for im in (ds_c,tp_c):
    panels.append(im.resize((820,int(im.height*820/im.width)),Image.LANCZOS))
gap=12; W=820; H=sum(p.height for p in panels)+gap
canvas=Image.new('RGB',(W,H),(240,243,247)); y=0
for p in panels:
    canvas.paste(p,(0,y)); y+=p.height+gap
canvas.save(os.path.join(out,'p7_ai_tokens.jpg'),quality=92)
print('p7_ai_tokens',canvas.size, 'h/w', round(canvas.height/canvas.width,3))
# printer photo full resize to 820 wide
pr=Image.open(os.path.join(base,'printer_3d.jpg')).convert('RGB')
pr=pr.resize((820,int(pr.height*820/pr.width)),Image.LANCZOS)
pr.save(os.path.join(out,'p7_3dprinter.jpg'),quality=92)
print('printer',pr.size)
