from PIL import Image, ImageDraw, ImageFont, ImageChops
import os
base=r'C:\dsh\dw-plugin\lark-work\shots'
out=r'C:\dsh\dw-plugin\lark-work\final-assets'
os.makedirs(out,exist_ok=True)
def stack(panels, gap=14, pad=0, bg=(255,255,255), target_w=820, name='x.jpg'):
    w=max(p.width for p in panels)
    h=sum(p.height for p in panels)+gap*(len(panels)-1)+2*pad
    canvas=Image.new('RGB',(w+2*pad,h+2*pad),bg)
    y=pad
    for p in panels:
        canvas.paste(p,(pad,y)); y+=p.height+gap
    if canvas.width!=target_w:
        nh=int(canvas.height*target_w/canvas.width)
        canvas=canvas.resize((target_w,nh),Image.LANCZOS)
    canvas.save(os.path.join(out,name),quality=90)
    print(name, canvas.size, 'h/w=',round(canvas.height/canvas.width,3))
# --- predict
def crop(name,x0,y0,x1,y1):
    return Image.open(os.path.join(base,name+'.jpg')).convert('RGB').crop((x0,y0,x1,y1))
pred=[crop('predict_top',332,88,1988,1045), crop('predict_test',332,88,1988,1190), crop('predict_p1',332,88,1988,1135)]
stack(pred,gap=14,name='p5_predict_long.jpg')
# --- algo
algo=[crop('algo_top2',395,88,1988,1190), crop('algo_p1',395,160,1988,1190), crop('algo_p2',395,160,1988,1135)]
stack(algo,gap=14,name='p5_algo_long.jpg')
# --- humandays
inv=Image.open(r'C:\dsh\dw-plugin\lark-work\ref-app-src\assets\shots\invest_new.png').convert('RGB')
hd=[inv.crop((380,20,3160,1085)), inv.crop((380,1075,3160,1695)), inv.crop((380,1700,3160,2000))]
stack(hd,gap=16,name='p5_humandays_long.jpg')
# --- skill (whiteboards)
def trim(im, pad=26, bgthr=248):
    g=im.convert('L')
    mask=g.point(lambda v: 255 if v<bgthr else 0)
    bbox=mask.getbbox()
    print('wb bbox',bbox)
    x0,y0,x1,y1=bbox
    return im.crop((max(0,x0-pad),max(0,y0-pad),min(im.width,x1+pad),min(im.height,y1+pad)))
wb1=trim(Image.open(r'C:\dsh\dw-plugin\lark-work\whiteboards\NxAZwZEP5hYxK8b1nq3cKXIWnoc.jpg').convert('RGB'))
wb2=trim(Image.open(r'C:\dsh\dw-plugin\lark-work\whiteboards\CuhJwPmRIhUpU3bTRKhcouIwnpc.jpg').convert('RGB'))
# resize each to width 800
def rw(im,w=800):
    return im.resize((w,int(im.height*w/im.width)),Image.LANCZOS)
wb1=rw(wb1,800); wb2=rw(wb2,800)
W=860
header=Image.new('RGB',(W,80),(31,78,121))
d=ImageDraw.Draw(header)
font=ImageFont.truetype(r'C:\Windows\Fonts\msyh.ttc',26)
d.text((24,18),'技能示例 ·《苹果公司组织结构与重点产品》',font=font,fill=(255,255,255))
font2=ImageFont.truetype(r'C:\Windows\Fonts\msyh.ttc',17)
d.text((24,51),'falcon 可编辑图生成  ·  输出 2 张可编辑 SVG 画板（组织架构图 / 产品时间线）',font=font2,fill=(210,225,240))
parts=[header]
# panels: white background w/ margins
for wb in (wb1,wb2):
    p=Image.new('RGB',(W,wb.height+24),(255,255,255)); p.paste(wb,((W-wb.width)//2,12)); parts.append(p)
gap=10; H=sum(p.height for p in parts)+gap*(len(parts)-1)
canvas=Image.new('RGB',(W,H),(235,240,246)); y=0
for p in parts: canvas.paste(p,(0,y)); y+=p.height+gap
canvas.save(os.path.join(out,'p5_skill_long.jpg'),quality=90)
print('p5_skill_long.jpg', canvas.size, 'h/w=',round(canvas.height/canvas.width,3))
# p4 training photo
Image.open(r'C:\dsh\dw-plugin\lark-work\ref-app-src\assets\shots\img2.webp').convert('RGB').save(os.path.join(out,'p4_training.jpg'),quality=92)
print('p4_training saved')
