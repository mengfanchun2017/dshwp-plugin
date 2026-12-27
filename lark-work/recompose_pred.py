from PIL import Image
import os
base=r'C:\dsh\dw-plugin\lark-work\shots'; out=r'C:\dsh\dw-plugin\lark-work\final-assets'
def crop(name,x0,y0,x1,y1):
    return Image.open(os.path.join(base,name+'.jpg')).convert('RGB').crop((x0,y0,x1,y1))
panels=[crop('predict_top',332,112,1988,1095), crop('predict_test',332,150,1988,1032), crop('predict_p1',332,112,1988,1135)]
gap=18; W=max(p.width for p in panels); H=sum(p.height for p in panels)+gap*(len(panels)-1)
canvas=Image.new('RGB',(W,H),(245,248,251)); y=0
for p in panels: canvas.paste(p,(0,y)); y+=p.height+gap
canvas=canvas.resize((820,int(H*820/W)),Image.LANCZOS)
canvas.save(os.path.join(out,'p5_predict_long.jpg'),quality=90); print(canvas.size)
