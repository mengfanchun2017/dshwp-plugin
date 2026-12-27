from PIL import Image
import os
base=r'C:\dsh\dw-plugin\lark-work\shots'
out=r'C:\dsh\dw-plugin\lark-work\final-assets'
def stack(panels, gap=16, bg=(245,248,251), target_w=820, name='x.jpg'):
    w=max(p.width for p in panels)
    h=sum(p.height for p in panels)+gap*(len(panels)-1)
    canvas=Image.new('RGB',(w,h),bg); y=0
    for p in panels:
        canvas.paste(p,((w-p.width)//2,y)); y+=p.height+gap
    if canvas.width!=target_w:
        nh=int(canvas.height*target_w/canvas.width)
        canvas=canvas.resize((target_w,nh),Image.LANCZOS)
    canvas.save(os.path.join(out,name),quality=90)
    print(name, canvas.size, 'h/w=',round(canvas.height/canvas.width,3))
def crop(name,x0,y0,x1,y1):
    return Image.open(os.path.join(base,name+'.jpg')).convert('RGB').crop((x0,y0,x1,y1))
# predict panels (no dark chrome)
pred=[crop('predict_top',332,112,1988,1095), crop('predict_test',332,135,1988,1032), crop('predict_p1',332,112,1988,1135)]
stack(pred,gap=18,name='p5_predict_long.jpg')
# algo panels
algo=[crop('algo_top2',395,112,1988,1132), crop('algo_p1',395,112,1988,1190), crop('algo_p2',395,112,1988,1135)]
stack(algo,gap=18,name='p5_algo_long.jpg')
# humandays portrait stack
inv=Image.open(r'C:\dsh\dw-plugin\lark-work\ref-app-src\assets\shots\invest_new.png').convert('RGB')
hd=[inv.crop((390,40,2330,1080)), inv.crop((2300,300,3140,1040)), inv.crop((390,1050,3160,1700)), inv.crop((390,1680,3160,2000))]
stack(hd,gap=18,name='p5_humandays_long.jpg')
